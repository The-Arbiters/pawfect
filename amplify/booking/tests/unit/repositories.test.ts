import {
  GetCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/errors';
import { GSI } from '../../core/constants';
import * as appointmentRepo from '../../core/repositories/appointmentRepo';
import * as providerRepo from '../../core/repositories/providerRepo';
import * as slotRepo from '../../core/repositories/slotRepo';
import * as tenantRepo from '../../core/repositories/tenantRepo';
import { toCanonicalIso } from '../../core/time';
import type {
  AppointmentRecord,
  ProviderRecord,
  RequestContext,
  TenantRecord,
} from '../../core/types';

function makeMockDeps(resolvedValue: unknown, tableName = 'TestTable') {
  const send = vi.fn().mockResolvedValue(resolvedValue);
  const docClient = { send } as unknown as DynamoDBDocumentClient;
  return { deps: { docClient, tableName }, send };
}

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    requestId: 'req-repo-1',
    userId: 'user-owner-1',
    groups: ['PET_OWNER'],
    isAdmin: false,
    ...overrides,
  };
}

const TENANT_A: TenantRecord = {
  tenantId: 'TEN_A',
  name: 'Clinic A',
  ownerUserId: 'user-vet-a',
  status: 'ACTIVE',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const PROVIDER_A: ProviderRecord = {
  providerId: 'PROV_A',
  tenantId: 'TEN_A',
  userId: 'user-vet-a',
  providerType: 'VET',
  status: 'APPROVED',
  displayName: 'Dr. Silva',
  district: 'COLOMBO',
  town: 'NUGEGODA',
  slotDurationMinutes: 30,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const APPOINTMENT_A: AppointmentRecord = {
  appointmentId: 'APT_1',
  tenantId: 'TEN_A',
  providerId: 'PROV_A',
  ownerId: 'user-owner-1',
  petId: 'PET_1',
  serviceId: 'SVC_1',
  status: 'CONFIRMED',
  startAt: '2026-12-26T09:00:00+05:30',
  endAt: '2026-12-26T09:30:00+05:30',
  slotKeys: ['SLOT#2026-12-26T09:00:00+05:30'],
  version: 1,
  createdAt: '2026-12-24T00:00:00Z',
  updatedAt: '2026-12-24T00:00:00Z',
};

describe('Layer 3: tenantRepo', () => {
  it('blocks cross-tenant access with 404 anti-enumeration WITHOUT calling DynamoDB', async () => {
    const { deps, send } = makeMockDeps({ Item: TENANT_A }, 'Tenants');
    const clinicBVet = makeCtx({
      userId: 'user-vet-b',
      groups: ['VET'],
      tenantId: 'TEN_B',
      providerId: 'PROV_B',
      providerStatus: 'APPROVED',
    });

    await expect(
      tenantRepo.getTenant(clinicBVet, 'TEN_A', deps),
    ).rejects.toThrow(NotFoundError);
    expect(send).not.toHaveBeenCalled();
  });

  it('returns the tenant record for the matching approved tenant via GetCommand', async () => {
    const { deps, send } = makeMockDeps({ Item: TENANT_A }, 'Tenants');
    const clinicAVet = makeCtx({
      userId: 'user-vet-a',
      groups: ['VET'],
      tenantId: 'TEN_A',
      providerStatus: 'APPROVED',
    });

    const result = await tenantRepo.getTenant(clinicAVet, 'TEN_A', deps);
    expect(result.tenantId).toBe('TEN_A');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetCommand);
  });

  it('returns any tenant record to ADMIN without a tenant context', async () => {
    const { deps, send } = makeMockDeps({ Item: TENANT_A }, 'Tenants');
    const admin = makeCtx({
      userId: 'user-admin',
      groups: ['ADMIN'],
      isAdmin: true,
    });

    await expect(
      tenantRepo.getTenant(admin, 'TEN_A', deps),
    ).resolves.toMatchObject({ tenantId: 'TEN_A' });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('Layer 3: providerRepo', () => {
  it('hides PENDING_APPROVAL providers behind 404 on getPublicProvider', async () => {
    const pendingProvider: ProviderRecord = {
      ...PROVIDER_A,
      status: 'PENDING_APPROVAL',
    };
    const { deps } = makeMockDeps({ Item: pendingProvider }, 'Providers');

    await expect(
      providerRepo.getPublicProvider('PROV_A', deps),
    ).rejects.toThrow(NotFoundError);
  });

  it('returns 404 (not 403) when a different tenant calls getScopedProvider', async () => {
    const { deps } = makeMockDeps({ Item: PROVIDER_A }, 'Providers');
    const clinicBVet = makeCtx({
      userId: 'user-vet-b',
      groups: ['VET'],
      tenantId: 'TEN_B',
      providerStatus: 'APPROVED',
    });

    await expect(
      providerRepo.getScopedProvider(clinicBVet, 'PROV_A', deps),
    ).rejects.toThrow(NotFoundError);
  });

  it('queries GSI-ByStatus with #status alias for ADMIN and blocks non-admins with 403', async () => {
    const { deps, send } = makeMockDeps({ Items: [PROVIDER_A] }, 'Providers');

    const nonAdmin = makeCtx({ groups: ['VET'], isAdmin: false });
    await expect(
      providerRepo.listByStatus(nonAdmin, 'PENDING_APPROVAL', deps),
    ).rejects.toThrow(ForbiddenError);
    expect(send).not.toHaveBeenCalled();

    const admin = makeCtx({ groups: ['ADMIN'], isAdmin: true });
    const items = await providerRepo.listByStatus(admin, 'PENDING_APPROVAL', deps);
    expect(items).toHaveLength(1);

    const cmd = send.mock.calls[0][0] as QueryCommand;
    expect(cmd).toBeInstanceOf(QueryCommand);
    expect(cmd.input.IndexName).toBe(GSI.PROVIDERS_BY_STATUS);
    expect(cmd.input.ExpressionAttributeNames).toEqual({ '#status': 'status' });
  });

  it('normalizes district and townPrefix to uppercase on sparse GSI-Discovery', async () => {
    const { deps, send } = makeMockDeps({ Items: [PROVIDER_A] }, 'Providers');

    await providerRepo.queryDiscovery(
      { providerType: 'VET', district: ' colombo ', townPrefix: ' nuge ' },
      deps,
    );

    const cmd = send.mock.calls[0][0] as QueryCommand;
    expect(cmd).toBeInstanceOf(QueryCommand);
    expect(cmd.input.IndexName).toBe(GSI.PROVIDERS_DISCOVERY);
    expect(cmd.input.KeyConditionExpression).toBe(
      'gsiDiscPK = :pk AND begins_with(gsiDiscSK, :townPrefix)',
    );
    expect(cmd.input.ExpressionAttributeValues).toEqual({
      ':pk': 'VET#COLOMBO',
      ':townPrefix': 'NUGE',
    });
  });
});

describe('Layer 3: slotRepo', () => {
  it('filters public slots by #status = OPEN and #ttl > nowEpoch to guard against TTL delay', async () => {
    const { deps, send } = makeMockDeps({ Items: [] }, 'AvailabilitySlots');

    await slotRepo.listPublicOpenSlots(
      'PROV_A',
      {
        fromIso: '2026-12-25T00:00:00+05:30',
        toIso: '2026-12-26T00:00:00+05:30',
        nowEpochSeconds: 1766600000,
      },
      deps,
    );

    const cmd = send.mock.calls[0][0] as QueryCommand;
    expect(cmd).toBeInstanceOf(QueryCommand);
    expect(cmd.input.FilterExpression).toBe('#status = :open AND #ttl > :nowEpoch');
    expect(cmd.input.ExpressionAttributeNames).toEqual({
      '#status': 'status',
      '#ttl': 'ttl',
    });
    expect(cmd.input.ExpressionAttributeValues).toMatchObject({
      ':pk': 'PROV#PROV_A',
      ':open': 'OPEN',
      ':nowEpoch': 1766600000,
    });
  });

  it('scopes listMyRules strictly to ctx.providerId and blocks callers without providerId', async () => {
    const { deps, send } = makeMockDeps({ Items: [] }, 'AvailabilitySlots');

    await expect(slotRepo.listMyRules(makeCtx(), deps)).rejects.toThrow(
      ForbiddenError,
    );

    const vetCtx = makeCtx({ groups: ['VET'], providerId: 'PROV_A' });
    await slotRepo.listMyRules(vetCtx, deps);

    const cmd = send.mock.calls[0][0] as QueryCommand;
    expect(cmd).toBeInstanceOf(QueryCommand);
    expect(cmd.input.ExpressionAttributeValues).toEqual({
      ':pk': 'PROV#PROV_A',
      ':prefix': 'RULE#',
    });
  });
});

describe('Layer 3: appointmentRepo', () => {
  it('allows owner, same-tenant provider, and ADMIN on getScopedAppointment, and returns 404 to strangers/other clinics', async () => {
    const { deps } = makeMockDeps({ Item: APPOINTMENT_A }, 'Appointments');

    const ownerCtx = makeCtx({ userId: 'user-owner-1' });
    const clinicACtx = makeCtx({
      userId: 'user-vet-a',
      tenantId: 'TEN_A',
      providerStatus: 'APPROVED',
    });
    const adminCtx = makeCtx({ userId: 'user-admin', isAdmin: true });
    const clinicBCtx = makeCtx({
      userId: 'user-vet-b',
      tenantId: 'TEN_B',
      providerStatus: 'APPROVED',
    });
    const strangerOwner = makeCtx({ userId: 'user-owner-999' });

    await expect(
      appointmentRepo.getScopedAppointment(ownerCtx, 'APT_1', deps),
    ).resolves.toMatchObject({ appointmentId: 'APT_1' });
    await expect(
      appointmentRepo.getScopedAppointment(clinicACtx, 'APT_1', deps),
    ).resolves.toMatchObject({ appointmentId: 'APT_1' });
    await expect(
      appointmentRepo.getScopedAppointment(adminCtx, 'APT_1', deps),
    ).resolves.toMatchObject({ appointmentId: 'APT_1' });

    await expect(
      appointmentRepo.getScopedAppointment(clinicBCtx, 'APT_1', deps),
    ).rejects.toThrow(NotFoundError);
    await expect(
      appointmentRepo.getScopedAppointment(strangerOwner, 'APT_1', deps),
    ).rejects.toThrow(NotFoundError);
  });

  it('enforces cross-clinic pet privacy on listAppointmentsByPet', async () => {
    const clinicBAppt: AppointmentRecord = {
      ...APPOINTMENT_A,
      appointmentId: 'APT_2',
      tenantId: 'TEN_B',
      providerId: 'PROV_B',
    };
    const { deps } = makeMockDeps(
      { Items: [APPOINTMENT_A, clinicBAppt] },
      'Appointments',
    );

    // Clinic B vet querying PET_1 must ONLY see Clinic B's appointment
    const clinicBVet = makeCtx({
      userId: 'user-vet-b',
      groups: ['VET'],
      tenantId: 'TEN_B',
      providerStatus: 'APPROVED',
    });
    const clinicBView = await appointmentRepo.listAppointmentsByPet(
      clinicBVet,
      'PET_1',
      undefined,
      deps,
    );
    expect(clinicBView.map((a) => a.appointmentId)).toEqual(['APT_2']);

    // The pet's own owner sees visits from BOTH clinics
    const ownerCtx = makeCtx({ userId: 'user-owner-1' });
    const ownerView = await appointmentRepo.listAppointmentsByPet(
      ownerCtx,
      'PET_1',
      undefined,
      deps,
    );
    expect(ownerView.map((a) => a.appointmentId)).toEqual(['APT_1', 'APT_2']);
  });

  it('queries sparse GSI-HoldExpiry with a bounded Limit on listExpiredHolds', async () => {
    const { deps, send } = makeMockDeps({ Items: [] }, 'Appointments');

    await appointmentRepo.listExpiredHolds('2026-12-24T12:00:00Z', 25, deps);

    const cmd = send.mock.calls[0][0] as QueryCommand;
    expect(cmd).toBeInstanceOf(QueryCommand);
    expect(cmd.input.IndexName).toBe(GSI.APPOINTMENTS_HOLD_EXPIRY);
    expect(cmd.input.Limit).toBe(25);
    expect(cmd.input.ExpressionAttributeValues).toEqual({
      ':holdStatus': 'AWAITING_PAYMENT',
      ':beforeIso': '2026-12-24T12:00:00.000Z',
    });
  });
});

describe.each(['PENDING_APPROVAL', 'REJECTED', 'SUSPENDED'] as const)(
  'Layer 3: %s provider in the same tenant',
  (providerStatus) => {
    // Not the record's own user or pet owner, so only tenant membership could grant access.
    const colleague = makeCtx({
      userId: 'user-vet-colleague',
      groups: ['VET'],
      tenantId: 'TEN_A',
      providerStatus,
    });

    it('gets 404 on getTenant, getScopedProvider and getScopedAppointment', async () => {
      const tenant = makeMockDeps({ Item: TENANT_A }, 'Tenants');
      const provider = makeMockDeps({ Item: PROVIDER_A }, 'Providers');
      const appointment = makeMockDeps({ Item: APPOINTMENT_A }, 'Appointments');

      await expect(
        tenantRepo.getTenant(colleague, 'TEN_A', tenant.deps),
      ).rejects.toThrow(NotFoundError);
      await expect(
        providerRepo.getScopedProvider(colleague, 'PROV_A', provider.deps),
      ).rejects.toThrow(NotFoundError);
      await expect(
        appointmentRepo.getScopedAppointment(colleague, 'APT_1', appointment.deps),
      ).rejects.toThrow(NotFoundError);
      expect(tenant.send).not.toHaveBeenCalled();
    });

    it('gets 403 on the tenant and provider list queries without calling DynamoDB', async () => {
      const { deps, send } = makeMockDeps({ Items: [] });

      await expect(providerRepo.listByTenant(colleague, deps)).rejects.toThrow(
        ForbiddenError,
      );
      await expect(
        appointmentRepo.listMyTenantAppointments(colleague, undefined, deps),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        appointmentRepo.listMyProviderAppointments(
          { ...colleague, providerId: 'PROV_C' },
          undefined,
          deps,
        ),
      ).rejects.toThrow(ForbiddenError);
      expect(send).not.toHaveBeenCalled();
    });
  },
);

const APPROVED_VET_A = makeCtx({
  userId: 'user-vet-a',
  groups: ['VET'],
  tenantId: 'TEN_A',
  providerId: 'PROV_A',
  providerStatus: 'APPROVED',
});

describe('Layer 3: canonical time handling', () => {
  const epoch = (iso: string) => Date.parse(iso) / 1000;

  it('normalizes +05:30 and Z inputs to the same UTC string and rejects bad input', () => {
    expect(toCanonicalIso('2026-12-26T09:00:00+05:30')).toBe(
      '2026-12-26T03:30:00.000Z',
    );
    expect(toCanonicalIso('2026-12-26T03:30:00Z')).toBe(
      '2026-12-26T03:30:00.000Z',
    );
    for (const bad of [
      '2026-12-26T09:00:00', // no offset
      '2026-02-30T09:00:00Z', // not a real day
      '2026-12-26T25:00:00Z',
      'tomorrow',
    ]) {
      expect(() => toCanonicalIso(bad)).toThrow(ValidationError);
    }
  });

  it('queries slots by canonical UTC sort keys', async () => {
    const { deps, send } = makeMockDeps({ Items: [], Item: {} });

    await slotRepo.listMySlots(
      APPROVED_VET_A,
      { fromIso: '2026-12-26T09:00:00+05:30', toIso: '2026-12-26T04:00:00Z' },
      deps,
    );
    await slotRepo.getMySlot(APPROVED_VET_A, '2026-12-26T09:00:00+05:30', deps);

    expect(send.mock.calls[0][0].input.ExpressionAttributeValues).toMatchObject({
      ':from': 'SLOT#2026-12-26T03:30:00.000Z',
      ':to': 'SLOT#2026-12-26T04:00:00.000Z',
    });
    expect(send.mock.calls[1][0].input.Key.sk).toBe(
      'SLOT#2026-12-26T03:30:00.000Z',
    );
  });

  it('clamps public slots to now and skips windows entirely in the past', async () => {
    const { deps, send } = makeMockDeps({ Items: [] });
    const window = {
      fromIso: '2026-12-25T00:00:00Z',
      toIso: '2026-12-26T00:00:00Z',
    };

    await slotRepo.listPublicOpenSlots(
      'PROV_A',
      { ...window, nowEpochSeconds: epoch('2026-12-25T10:00:00Z') },
      deps,
    );
    expect(send.mock.calls[0][0].input.ExpressionAttributeValues[':from']).toBe(
      'SLOT#2026-12-25T10:00:00.000Z',
    );

    await expect(
      slotRepo.listPublicOpenSlots(
        'PROV_A',
        { ...window, nowEpochSeconds: epoch('2026-12-27T00:00:00Z') },
        deps,
      ),
    ).resolves.toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('rejects reversed ranges with ValidationError before calling DynamoDB', async () => {
    const { deps, send } = makeMockDeps({ Items: [] });
    const reversed = {
      fromIso: '2026-12-27T00:00:00Z',
      toIso: '2026-12-26T00:00:00Z',
    };

    await expect(
      slotRepo.listPublicOpenSlots('PROV_A', reversed, deps),
    ).rejects.toThrow(ValidationError);
    await expect(
      slotRepo.listMySlots(APPROVED_VET_A, reversed, deps),
    ).rejects.toThrow(ValidationError);
    await expect(
      slotRepo.listMyExceptions(
        APPROVED_VET_A,
        { fromDate: '2026-12-27', toDate: '2026-12-26' },
        deps,
      ),
    ).rejects.toThrow(ValidationError);
    await expect(
      appointmentRepo.listMyProviderAppointments(APPROVED_VET_A, reversed, deps),
    ).rejects.toThrow(ValidationError);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('Layer 3: public provider DTO, duplicates and pagination', () => {
  const stored: ProviderRecord = {
    ...PROVIDER_A,
    gsiDiscPK: 'VET#COLOMBO',
    gsiDiscSK: 'NUGEGODA#PROV_A',
  };
  const publicKeys = [
    'createdAt',
    'displayName',
    'district',
    'providerId',
    'providerType',
    'slotDurationMinutes',
    'status',
    'town',
    'updatedAt',
  ];

  it('never exposes private fields and drops non-APPROVED discovery items', async () => {
    const single = makeMockDeps({ Item: stored });
    const provider = await providerRepo.getPublicProvider('PROV_A', single.deps);
    expect(Object.keys(provider).sort()).toEqual(publicKeys);

    const search = makeMockDeps({
      Items: [stored, { ...stored, providerId: 'PROV_S', status: 'SUSPENDED' }],
    });
    const results = await providerRepo.queryDiscovery(
      { providerType: 'VET', district: 'COLOMBO' },
      search.deps,
    );
    expect(results.items.map((r) => r.providerId)).toEqual(['PROV_A']);
    expect(Object.keys(results.items[0]).sort()).toEqual(publicKeys);
    expect(results.nextCursor).toBeNull();
  });

  it('fails closed when findByUserId matches two profiles', async () => {
    const { deps, send } = makeMockDeps({ Items: [PROVIDER_A, PROVIDER_A] });

    await expect(providerRepo.findByUserId('user-vet-a', deps)).rejects.toThrow(
      'Duplicate provider profiles detected for user',
    );
    expect(send.mock.calls[0][0].input.Limit).toBe(2);
  });

  it('collects every page on listByStatus', async () => {
    const { deps, send } = makeMockDeps({ Items: [PROVIDER_A] });
    send.mockResolvedValueOnce({
      Items: [PROVIDER_A],
      LastEvaluatedKey: { providerId: 'PROV_A' },
    });

    const items = await providerRepo.listByStatus(
      makeCtx({ isAdmin: true }),
      'APPROVED',
      deps,
    );
    expect(items).toHaveLength(2);
    expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual({
      providerId: 'PROV_A',
    });
  });

  it('keeps paging listAppointmentsByPet until the limit of authorized records is met', async () => {
    const mine = (appointmentId: string) => ({
      ...APPOINTMENT_A,
      appointmentId,
      tenantId: 'TEN_B',
    });
    const { deps, send } = makeMockDeps({ Items: [] });
    send
      .mockResolvedValueOnce({
        Items: [APPOINTMENT_A],
        LastEvaluatedKey: { appointmentId: 'APT_1' },
      })
      .mockResolvedValueOnce({
        Items: [mine('APT_2')],
        LastEvaluatedKey: { appointmentId: 'APT_2' },
      })
      .mockResolvedValueOnce({
        Items: [mine('APT_3'), mine('APT_4')],
        LastEvaluatedKey: { appointmentId: 'APT_4' },
      });

    const result = await appointmentRepo.listAppointmentsByPet(
      makeCtx({
        userId: 'user-vet-b',
        tenantId: 'TEN_B',
        providerStatus: 'APPROVED',
      }),
      'PET_1',
      { limit: 2 },
      deps,
    );

    expect(result.map((a) => a.appointmentId)).toEqual(['APT_2', 'APT_3']);
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[0][0].input.Limit).toBeUndefined();
    expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual({
      appointmentId: 'APT_1',
    });
  });
});
