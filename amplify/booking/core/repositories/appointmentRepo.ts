import {
  GetCommand,
  QueryCommand,
  type QueryCommandInput,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import { ForbiddenError, NotFoundError } from '../../../shared/errors';
import { GSI, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import type { AppointmentRecord, RequestContext } from '../types';
import { hasApprovedTenantAccess } from '../auth/policies';
import { assertValidTimeRange, toCanonicalIso } from '../time';

export interface AppointmentTimeRange {
  fromIso?: string;
  toIso?: string;
  limit?: number;
}

/**
 * Record-level authorization predicate:
 * Only ADMIN, the booking pet owner, or a provider within the appointment's tenant may access it.
 */
function canAccessAppointment(
  ctx: RequestContext,
  item: AppointmentRecord,
): boolean {
  return (
    ctx.isAdmin ||
    item.ownerId === ctx.userId ||
    hasApprovedTenantAccess(ctx, item.tenantId)
  );
}

/**
 * Builds a KeyConditionExpression for any Appointments GSI whose sort key is `startAt`.
 */
function buildStartAtQuery(
  tableName: string,
  indexName: string,
  pkAttr: string,
  pkValue: string,
  range?: AppointmentTimeRange,
): QueryCommandInput {
  let keyCondition = `${pkAttr} = :pk`;
  const values: Record<string, unknown> = { ':pk': pkValue };
  const { fromIso, toIso } = assertValidTimeRange(range?.fromIso, range?.toIso);

  if (fromIso && toIso) {
    keyCondition += ' AND startAt BETWEEN :fromIso AND :toIso';
    values[':fromIso'] = fromIso;
    values[':toIso'] = toIso;
  } else if (fromIso) {
    keyCondition += ' AND startAt >= :fromIso';
    values[':fromIso'] = fromIso;
  } else if (toIso) {
    keyCondition += ' AND startAt <= :toIso';
    values[':toIso'] = toIso;
  }

  return {
    TableName: tableName,
    IndexName: indexName,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeValues: values,
    ...(range?.limit !== undefined ? { Limit: range.limit } : {}),
  };
}

/**
 * Fetches a single appointment by ID with strict record-level isolation.
 * Throws 404 (not 403) if the caller is neither the owner, the appointment's tenant, nor ADMIN.
 */
export async function getScopedAppointment(
  ctx: RequestContext,
  appointmentId: string,
  deps?: RepoDeps,
): Promise<AppointmentRecord> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const response = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: { appointmentId },
    }),
  );

  const item = response.Item as AppointmentRecord | undefined;
  if (!item || !canAccessAppointment(ctx, item)) {
    throw new NotFoundError('Appointment not found');
  }

  return item;
}

/**
 * Lists appointments booked by the authenticated pet owner via GSI-ByOwner.
 */
export async function listMyOwnerAppointments(
  ctx: RequestContext,
  range?: AppointmentTimeRange,
  deps?: RepoDeps,
): Promise<AppointmentRecord[]> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const params = buildStartAtQuery(
    tableName,
    GSI.APPOINTMENTS_BY_OWNER,
    'ownerId',
    ctx.userId,
    range,
  );

  const response = await docClient.send(new QueryCommand(params));
  return (response.Items ?? []) as AppointmentRecord[];
}

/**
 * Lists appointments assigned to the authenticated provider via GSI-ByProvider.
 */
export async function listMyProviderAppointments(
  ctx: RequestContext,
  range?: AppointmentTimeRange,
  deps?: RepoDeps,
): Promise<AppointmentRecord[]> {
  if (!ctx.providerId || ctx.providerStatus !== 'APPROVED') {
    throw new ForbiddenError(
      'Approved provider context is required to list provider appointments',
    );
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const params = buildStartAtQuery(
    tableName,
    GSI.APPOINTMENTS_BY_PROVIDER,
    'providerId',
    ctx.providerId,
    range,
  );

  const response = await docClient.send(new QueryCommand(params));
  return (response.Items ?? []) as AppointmentRecord[];
}

/**
 * Lists all appointments for the authenticated clinic/tenant via GSI-ByTenant.
 */
export async function listMyTenantAppointments(
  ctx: RequestContext,
  range?: AppointmentTimeRange,
  deps?: RepoDeps,
): Promise<AppointmentRecord[]> {
  if (!ctx.tenantId || !hasApprovedTenantAccess(ctx, ctx.tenantId)) {
    throw new ForbiddenError(
      'Approved tenant context is required to list clinic appointments',
    );
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const params = buildStartAtQuery(
    tableName,
    GSI.APPOINTMENTS_BY_TENANT,
    'tenantId',
    ctx.tenantId,
    range,
  );

  const response = await docClient.send(new QueryCommand(params));
  return (response.Items ?? []) as AppointmentRecord[];
}

/**
 * Lists appointments for a specific pet via GSI-ByPet, strictly filtered to records
 * the caller is authorized to see (protects cross-clinic and cross-owner privacy).
 */
export async function listAppointmentsByPet(
  ctx: RequestContext,
  petId: string,
  range?: AppointmentTimeRange,
  deps?: RepoDeps,
): Promise<AppointmentRecord[]> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const params = buildStartAtQuery(
    tableName,
    GSI.APPOINTMENTS_BY_PET,
    'petId',
    petId,
    // DynamoDB's Limit counts rows before authorization, so apply it below instead.
    { ...range, limit: undefined },
  );
  const limit = range?.limit;
  const authorized: AppointmentRecord[] = [];
  let startKey: Record<string, unknown> | undefined;

  do {
    const response: QueryCommandOutput = await docClient.send(
      new QueryCommand({ ...params, ExclusiveStartKey: startKey }),
    );
    const items = (response.Items ?? []) as AppointmentRecord[];
    authorized.push(...items.filter((item) => canAccessAppointment(ctx, item)));
    startKey = response.LastEvaluatedKey;
  } while (startKey && (limit === undefined || authorized.length < limit));

  return authorized.slice(0, limit);
}

/**
 * Internal system query (Phase 8 hold-sweeper Lambda):
 * Finds AWAITING_PAYMENT holds whose holdExpiresAt <= beforeIso via sparse GSI-HoldExpiry.
 */
export async function listExpiredHolds(
  beforeIso: string,
  limit = 50,
  deps?: RepoDeps,
): Promise<AppointmentRecord[]> {
  const before = toCanonicalIso(beforeIso, 'beforeIso');
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.APPOINTMENTS, deps);
  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: GSI.APPOINTMENTS_HOLD_EXPIRY,
      KeyConditionExpression:
        'holdStatus = :holdStatus AND holdExpiresAt <= :beforeIso',
      ExpressionAttributeValues: {
        ':holdStatus': 'AWAITING_PAYMENT',
        ':beforeIso': before,
      },
      Limit: limit,
    }),
  );

  return (response.Items ?? []) as AppointmentRecord[];
}
