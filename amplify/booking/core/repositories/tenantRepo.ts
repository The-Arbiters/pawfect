import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { NotFoundError } from '../../../shared/errors';
import { TABLE_ENV } from '../constants';
import { resolveRepoDeps, type RepoDeps } from '../db';
import type { RequestContext, TenantRecord } from '../types';
import { hasApprovedTenantAccess } from '../auth/policies';

/**
 * Fetches a Tenant record scoped to the caller's server-resolved tenantId.
 * Throws 404 (not 403) on cross-tenant access to prevent tenant ID enumeration.
 */
export async function getTenant(
  ctx: RequestContext,
  tenantId: string,
  deps?: RepoDeps,
): Promise<TenantRecord> {
  const isAllowed = ctx.isAdmin || hasApprovedTenantAccess(ctx, tenantId);

  if (!isAllowed) {
    throw new NotFoundError('Tenant not found');
  }

  const { docClient, tableName } = resolveRepoDeps(TABLE_ENV.TENANTS, deps);
  const response = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: { tenantId },
    }),
  );

  if (!response.Item) {
    throw new NotFoundError('Tenant not found');
  }

  return response.Item as TenantRecord;
}