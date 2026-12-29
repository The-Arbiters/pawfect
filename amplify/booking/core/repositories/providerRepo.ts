import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type QueryCommandInput,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import type { z } from 'zod';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/errors';
import { GSI, KEY_PREFIX, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import { hasApprovedTenantAccess } from '../auth/policies';
import {
  DEFAULT_BOOKING_POLICY,
  type ProviderRecord,
  type ProviderService,
  type ProviderStatus,
  type ProviderType,
  type PublicProviderRecord,
  type RequestContext,
  type TenantRecord,
} from '../types';
import {
  assertServicesAlignWithSlotDuration,
  type OnboardingSchema,
  type UpdatePolicySchema,
  type UpdateProfileSchema,
  type UpdateServicesSchema,
} from '../validation/schemas';

export interface DiscoveryQueryInput {
  providerType: ProviderType;
  district: string;
  townPrefix?: string;
  limit?: number;
  cursor?: string;
}

export interface DiscoveryPageResult {
  items: PublicProviderRecord[];
  nextCursor: string | null;
}

export interface OnboardDeps extends RepoDeps {
  tenantsTableName?: string;
}

function alreadyOnboarded(): AppError {
  return new AppError(
    409,
    'ALREADY_ONBOARDED',
    'A provider profile already exists for this account',
  );
}

/**
 * Builds normalized uppercase GSI-Discovery keys for an APPROVED provider.
 */
export function buildDiscoveryKeys(
  providerType: ProviderType,
  district: string,
  town: string,
  providerId: string,
): { gsiDiscPK: string; gsiDiscSK: string } {
  return {
    gsiDiscPK: `${providerType}#${district.trim().toUpperCase()}`,
    gsiDiscSK: `${town.trim().toUpperCase()}#${providerId}`,
  };
}

// Explicit allow-list: new ProviderRecord fields stay private by default.
function toPublicProvider(record: ProviderRecord): PublicProviderRecord {
  return {
    providerId: record.providerId,
    providerType: record.providerType,
    status: record.status,
    displayName: record.displayName,
    district: record.district,
    town: record.town,
    slotDurationMinutes: record.slotDurationMinutes,
    ...(record.bio !== undefined ? { bio: record.bio } : {}),
    ...(record.phone !== undefined ? { phone: record.phone } : {}),
    ...(record.address !== undefined ? { address: record.address } : {}),
    ...(record.services !== undefined
      ? { services: record.services.filter((s) => s.isActive) }
      : {}),
    ...(record.bookingPolicy !== undefined
      ? { bookingPolicy: record.bookingPolicy }
      : {}),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function encodeCursor(key: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(key)).toString('base64url');
}

function decodeCursor(
  cursor: string,
  pk: string,
  normalizedTownPrefix = '',
): { providerId: string; gsiDiscPK: string; gsiDiscSK: string } {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (parsed && typeof parsed === 'object') {
      const k = parsed as Record<string, unknown>;
      if (
        k.gsiDiscPK === pk &&
        typeof k.providerId === 'string' &&
        k.providerId.length > 0 &&
        typeof k.gsiDiscSK === 'string' &&
        k.gsiDiscSK.startsWith(normalizedTownPrefix) &&
        k.gsiDiscSK.endsWith(`#${k.providerId}`)
      ) {
        return {
          providerId: k.providerId,
          gsiDiscPK: pk,
          gsiDiscSK: k.gsiDiscSK,
        };
      }
    }
  } catch {
    // Malformed base64/JSON falls through to 400 below.
  }
  throw new ValidationError('Invalid cursor');
}

/**
 * Looks up a provider profile by Cognito userId (sub) via GSI-ByUser.
 */
export async function findByUserId(
  userId: string,
  deps?: RepoDeps,
): Promise<ProviderRecord | null> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: GSI.PROVIDERS_BY_USER,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId,
      },
      Limit: 2,
    }),
  );

  // Picking one of several would pick a tenant at random, so fail closed.
  if ((response.Items?.length ?? 0) > 1) {
    throw new Error('Duplicate provider profiles detected for user');
  }

  const item = response.Items?.[0] as ProviderRecord | undefined;
  return item ?? null;
}

/**
 * Public read: returns a provider ONLY if status === 'APPROVED'.
 * Pending, rejected, or suspended providers return 404 to avoid leaking unapproved profiles.
 */
export async function getPublicProvider(
  providerId: string,
  deps?: RepoDeps,
): Promise<PublicProviderRecord> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: { providerId },
    }),
  );

  const item = response.Item as ProviderRecord | undefined;
  if (!item || item.status !== 'APPROVED') {
    throw new NotFoundError('Provider not found');
  }

  return toPublicProvider(item);
}

/**
 * Authenticated scoped read: allows only ADMIN, the provider themselves,
 * or another approved user in the same tenant. Cross-tenant access throws 404.
 */
export async function getScopedProvider(
  ctx: RequestContext,
  providerId: string,
  deps?: RepoDeps,
): Promise<ProviderRecord> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: { providerId },
    }),
  );

  const item = response.Item as ProviderRecord | undefined;
  if (!item) {
    throw new NotFoundError('Provider not found');
  }

  const isAllowed =
    ctx.isAdmin ||
    item.userId === ctx.userId ||
    hasApprovedTenantAccess(ctx, item.tenantId);

  if (!isAllowed) {
    throw new NotFoundError('Provider not found');
  }

  return item;
}

/**
 * Lists all providers belonging to the caller's server-resolved tenant via GSI-ByTenant.
 */
export async function listByTenant(
  ctx: RequestContext,
  deps?: RepoDeps,
): Promise<ProviderRecord[]> {
  if (!ctx.tenantId || !hasApprovedTenantAccess(ctx, ctx.tenantId)) {
    throw new ForbiddenError(
      'Approved tenant context is required to list clinic providers',
    );
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: GSI.PROVIDERS_BY_TENANT,
      KeyConditionExpression: 'tenantId = :tenantId',
      ExpressionAttributeValues: {
        ':tenantId': ctx.tenantId,
      },
    }),
  );

  return (response.Items ?? []) as ProviderRecord[];
}

/**
 * Admin-only lookup by lifecycle status (e.g., PENDING_APPROVAL queue) via GSI-ByStatus.
 * Escapes DynamoDB reserved keyword 'status' via #status.
 */
export async function listByStatus(
  ctx: RequestContext,
  status: ProviderStatus,
  deps?: RepoDeps,
): Promise<ProviderRecord[]> {
  if (!ctx.isAdmin) {
    throw new ForbiddenError(
      'Admin privileges are required to list providers by status',
    );
  }
  return queryProvidersByStatus(status, deps);
}

/**
 * System-only GSI-ByStatus query (no caller ctx), e.g. for the daily slot-generator.
 * Never expose this directly to an HTTP route: use the admin-checked listByStatus.
 */
export async function queryProvidersByStatus(
  status: ProviderStatus,
  deps?: RepoDeps,
): Promise<ProviderRecord[]> {
  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const providers: ProviderRecord[] = [];
  let startKey: Record<string, unknown> | undefined;

  do {
    const response: QueryCommandOutput = await docClient.send(
      new QueryCommand({
        TableName: tableName,
        IndexName: GSI.PROVIDERS_BY_STATUS,
        KeyConditionExpression: '#status = :status',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':status': status,
        },
        ExclusiveStartKey: startKey,
      }),
    );
    providers.push(...((response.Items ?? []) as ProviderRecord[]));
    startKey = response.LastEvaluatedKey;
  } while (startKey);

  return providers;
}

/**
 * Public discovery search using sparse GSI-Discovery (contains APPROVED providers only).
 * Normalizes district and optional townPrefix to uppercase/trimmed keys and validates cursors.
 */
export async function queryDiscovery(
  input: DiscoveryQueryInput,
  deps?: RepoDeps,
): Promise<DiscoveryPageResult> {
  const normalizedDistrict = input.district.trim().toUpperCase();
  const normalizedTown = input.townPrefix?.trim().toUpperCase() ?? '';

  const pkValue = `${input.providerType}#${normalizedDistrict}`;
  const expressionValues: Record<string, unknown> = {
    ':pk': pkValue,
  };

  let keyCondition = 'gsiDiscPK = :pk';
  if (normalizedTown.length > 0) {
    keyCondition += ' AND begins_with(gsiDiscSK, :townPrefix)';
    expressionValues[':townPrefix'] = normalizedTown;
  }

  const exclusiveStartKey = input.cursor
    ? decodeCursor(input.cursor, pkValue, normalizedTown)
    : undefined;

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const params: QueryCommandInput = {
    TableName: tableName,
    IndexName: GSI.PROVIDERS_DISCOVERY,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeValues: expressionValues,
    ...(input.limit !== undefined ? { Limit: input.limit } : {}),
    ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
  };

  const response = await docClient.send(new QueryCommand(params));
  const items = ((response.Items ?? []) as ProviderRecord[])
    .filter((item) => item.status === 'APPROVED')
    .map(toPublicProvider);

  return {
    items,
    nextCursor: response.LastEvaluatedKey
      ? encodeCursor(response.LastEvaluatedKey)
      : null,
  };
}

/**
 * Atomically creates Tenant + Provider + USER#<userId> uniqueness guard in one transaction.
 * Activates immediately if the caller already holds the Cognito group for input.providerType.
 */
export async function onboardProvider(
  ctx: RequestContext,
  input: z.output<typeof OnboardingSchema>,
  deps?: OnboardDeps,
): Promise<{ tenant: TenantRecord; provider: ProviderRecord }> {
  const existing = await findByUserId(ctx.userId, deps);
  if (existing) {
    throw alreadyOnboarded();
  }

  const { docClient, tableName: providersTable } = resolveRepoDeps(
    TABLE_ENV.PROVIDERS,
    deps,
  );
  const { tableName: tenantsTable } = resolveRepoDeps(TABLE_ENV.TENANTS, {
    docClient,
    tableName: deps?.tenantsTableName,
  });

  const approved = ctx.groups.includes(input.providerType);
  const now = new Date().toISOString();
  const tenantId = `${KEY_PREFIX.TENANT_ID}${ulid()}`;
  const providerId = `${KEY_PREFIX.PROVIDER_ID}${ulid()}`;

  const tenant: TenantRecord = {
    tenantId,
    name: input.businessName,
    ownerUserId: ctx.userId,
    status: approved ? 'ACTIVE' : 'PENDING_APPROVAL',
    createdAt: now,
    updatedAt: now,
  };

  const provider: ProviderRecord = {
    providerId,
    tenantId,
    userId: ctx.userId,
    providerType: input.providerType,
    status: approved ? 'APPROVED' : 'PENDING_APPROVAL',
    displayName: input.displayName,
    district: input.district,
    town: input.town,
    slotDurationMinutes: input.slotDurationMinutes,
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.address !== undefined ? { address: input.address } : {}),
    bookingPolicy: { ...DEFAULT_BOOKING_POLICY },
    ...(approved
      ? buildDiscoveryKeys(
          input.providerType,
          input.district,
          input.town,
          providerId,
        )
      : {}),
    createdAt: now,
    updatedAt: now,
  };

  // Guard item has no userId/tenantId/status/gsiDisc* attributes, so it stays
  // invisible to GSI-ByUser, GSI-ByTenant, GSI-ByStatus, and GSI-Discovery.
  const guardItem = {
    providerId: `${KEY_PREFIX.USER_GUARD}${ctx.userId}`,
    guardTenantId: tenantId,
    createdAt: now,
  };

  try {
    await docClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: tenantsTable,
              Item: tenant,
              ConditionExpression: 'attribute_not_exists(tenantId)',
            },
          },
          {
            Put: {
              TableName: providersTable,
              Item: provider,
              ConditionExpression: 'attribute_not_exists(providerId)',
            },
          },
          {
            Put: {
              TableName: providersTable,
              Item: guardItem,
              ConditionExpression: 'attribute_not_exists(providerId)',
            },
          },
        ],
      }),
    );
  } catch (err) {
    const guardCode = (
      err as { CancellationReasons?: Array<{ Code?: string }> }
    ).CancellationReasons?.[2]?.Code;
    if (guardCode === 'ConditionalCheckFailed') {
      throw alreadyOnboarded();
    }
    if (guardCode === 'TransactionConflict') {
      throw new ConflictError('Onboarding in progress, please retry');
    }
    throw err;
  }

  return { tenant, provider };
}

/**
 * Promotes a PENDING_APPROVAL provider & tenant once their Cognito role group is granted.
 * Never promotes SUSPENDED or REJECTED profiles.
 */
export async function activateIfApproved(
  ctx: RequestContext,
  record: ProviderRecord,
  deps?: OnboardDeps,
): Promise<ProviderRecord> {
  if (
    record.status !== 'PENDING_APPROVAL' ||
    !ctx.groups.includes(record.providerType)
  ) {
    return record;
  }

  const { docClient, tableName: providersTable } = resolveRepoDeps(
    TABLE_ENV.PROVIDERS,
    deps,
  );
  const { tableName: tenantsTable } = resolveRepoDeps(TABLE_ENV.TENANTS, {
    docClient,
    tableName: deps?.tenantsTableName,
  });

  const now = new Date().toISOString();
  const discoveryKeys = buildDiscoveryKeys(
    record.providerType,
    record.district,
    record.town,
    record.providerId,
  );

  try {
    await docClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: providersTable,
              Key: { providerId: record.providerId },
              UpdateExpression:
                'SET #status = :approved, gsiDiscPK = :pk, gsiDiscSK = :sk, updatedAt = :now',
              ConditionExpression: '#status = :pending',
              ExpressionAttributeNames: {
                '#status': 'status',
              },
              ExpressionAttributeValues: {
                ':approved': 'APPROVED',
                ':pending': 'PENDING_APPROVAL',
                ':pk': discoveryKeys.gsiDiscPK,
                ':sk': discoveryKeys.gsiDiscSK,
                ':now': now,
              },
            },
          },
          {
            Update: {
              TableName: tenantsTable,
              Key: { tenantId: record.tenantId },
              UpdateExpression: 'SET #status = :active, updatedAt = :now',
              ConditionExpression: '#status = :pending OR #status = :active',
              ExpressionAttributeNames: {
                '#status': 'status',
              },
              ExpressionAttributeValues: {
                ':active': 'ACTIVE',
                ':pending': 'PENDING_APPROVAL',
                ':now': now,
              },
            },
          },
        ],
      }),
    );

    return {
      ...record,
      status: 'APPROVED',
      ...discoveryKeys,
      updatedAt: now,
    };
  } catch (err) {
    if ((err as { name?: string })?.name === 'TransactionCanceledException') {
      const reread = await docClient.send(
        new GetCommand({
          TableName: providersTable,
          Key: { providerId: record.providerId },
          ConsistentRead: true,
        }),
      );
      return (reread.Item as ProviderRecord | undefined) ?? record;
    }
    throw err;
  }
}

async function updateOwnProvider(
  ctx: RequestContext,
  fields: Partial<ProviderRecord>,
  deps?: RepoDeps,
  readUpdatedAt?: string,
): Promise<ProviderRecord> {
  if (!ctx.providerId || !ctx.tenantId || ctx.providerStatus !== 'APPROVED') {
    throw new ForbiddenError('Approved provider context is required');
  }

  const now = new Date().toISOString();
  const entries = Object.entries({ ...fields, updatedAt: now }).filter(
    ([, value]) => value !== undefined,
  );

  const names: Record<string, string> = {
    '#condStatus': 'status',
    '#condTenantId': 'tenantId',
  };
  const values: Record<string, unknown> = {
    ':condApproved': 'APPROVED',
    ':condTenantId': ctx.tenantId,
  };
  const setClauses: string[] = [];

  entries.forEach(([key, value], index) => {
    const nameKey = `#f${index}`;
    const valueKey = `:v${index}`;
    names[nameKey] = key;
    values[valueKey] = value;
    setClauses.push(`${nameKey} = ${valueKey}`);
  });

  let conditionExpression =
    '#condStatus = :condApproved AND #condTenantId = :condTenantId';
  if (readUpdatedAt !== undefined) {
    names['#condUpdatedAt'] = 'updatedAt';
    values[':condUpdatedAt'] = readUpdatedAt;
    conditionExpression += ' AND #condUpdatedAt = :condUpdatedAt';
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);

  try {
    const response = await docClient.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { providerId: ctx.providerId },
        UpdateExpression: `SET ${setClauses.join(', ')}`,
        ConditionExpression: conditionExpression,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW',
      }),
    );
    return response.Attributes as ProviderRecord;
  } catch (err) {
    if (
      (err as { name?: string })?.name === 'ConditionalCheckFailedException'
    ) {
      throw new ConflictError('Profile changed, please retry');
    }
    throw err;
  }
}

export async function updateMyProfile(
  ctx: RequestContext,
  input: z.output<typeof UpdateProfileSchema>,
  deps?: RepoDeps,
): Promise<ProviderRecord> {
  if (!ctx.providerId || ctx.providerStatus !== 'APPROVED') {
    throw new ForbiddenError('Approved provider context is required');
  }

  const current = await getScopedProvider(ctx, ctx.providerId, deps);

  if (
    input.slotDurationMinutes !== undefined &&
    current.services &&
    current.services.length > 0
  ) {
    assertServicesAlignWithSlotDuration(
      current.services,
      input.slotDurationMinutes,
    );
  }

  const nextDistrict = input.district ?? current.district;
  const nextTown = input.town ?? current.town;
  const discoveryKeys = buildDiscoveryKeys(
    current.providerType,
    nextDistrict,
    nextTown,
    current.providerId,
  );

  return updateOwnProvider(
    ctx,
    { ...input, ...discoveryKeys },
    deps,
    current.updatedAt,
  );
}

export async function updateMyServices(
  ctx: RequestContext,
  input: z.output<typeof UpdateServicesSchema>,
  deps?: RepoDeps,
): Promise<ProviderRecord> {
  if (!ctx.providerId || ctx.providerStatus !== 'APPROVED') {
    throw new ForbiddenError('Approved provider context is required');
  }

  const current = await getScopedProvider(ctx, ctx.providerId, deps);
  assertServicesAlignWithSlotDuration(
    input.services,
    current.slotDurationMinutes,
  );

  const services: ProviderService[] = input.services.map((svc) => ({
    ...svc,
    serviceId: svc.serviceId ?? `SVC_${ulid()}`,
  }));

  return updateOwnProvider(ctx, { services }, deps, current.updatedAt);
}

export async function updateMyPolicy(
  ctx: RequestContext,
  input: z.output<typeof UpdatePolicySchema>,
  deps?: RepoDeps,
): Promise<ProviderRecord> {
  return updateOwnProvider(ctx, { bookingPolicy: input }, deps);
}