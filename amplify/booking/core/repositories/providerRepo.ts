import {
  GetCommand,
  QueryCommand,
  type QueryCommandInput,
} from '@aws-sdk/lib-dynamodb';
import { ForbiddenError, NotFoundError } from '../../../shared/errors';
import { GSI, TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import type {
  ProviderRecord,
  ProviderStatus,
  ProviderType,
  RequestContext,
} from '../types';

export interface DiscoveryQueryInput {
  providerType: ProviderType;
  district: string;
  townPrefix?: string;
  limit?: number;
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
      Limit: 1,
    }),
  );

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
): Promise<ProviderRecord> {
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

  return item;
}

/**
 * Authenticated scoped read: allows only ADMIN, the provider themselves,
 * or another user in the same tenant. Cross-tenant access throws 404.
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
    (Boolean(ctx.tenantId) && item.tenantId === ctx.tenantId);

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
  if (!ctx.tenantId) {
    throw new ForbiddenError(
      'Tenant context is required to list clinic providers',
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

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const response = await docClient.send(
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
    }),
  );

  return (response.Items ?? []) as ProviderRecord[];
}

/**
 * Public discovery search using sparse GSI-Discovery (contains APPROVED providers only).
 * Normalizes district and optional townPrefix to uppercase/trimmed keys.
 */
export async function queryDiscovery(
  input: DiscoveryQueryInput,
  deps?: RepoDeps,
): Promise<ProviderRecord[]> {
  const normalizedDistrict = input.district.trim().toUpperCase();
  const normalizedTown = input.townPrefix?.trim().toUpperCase();

  const pkValue = `${input.providerType}#${normalizedDistrict}`;
  const expressionValues: Record<string, unknown> = {
    ':pk': pkValue,
  };

  let keyCondition = 'gsiDiscPK = :pk';
  if (normalizedTown && normalizedTown.length > 0) {
    keyCondition += ' AND begins_with(gsiDiscSK, :townPrefix)';
    expressionValues[':townPrefix'] = normalizedTown;
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.PROVIDERS, deps);
  const params: QueryCommandInput = {
    TableName: tableName,
    IndexName: GSI.PROVIDERS_DISCOVERY,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeValues: expressionValues,
    ...(input.limit !== undefined ? { Limit: input.limit } : {}),
  };

  const response = await docClient.send(new QueryCommand(params));
  return (response.Items ?? []) as ProviderRecord[];
}