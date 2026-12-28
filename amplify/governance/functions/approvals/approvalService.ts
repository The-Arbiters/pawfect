import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { DocClientLike } from '../../../booking/core/db';
import { ConflictError, NotFoundError } from '../../../shared/errors';
import type { SubmitInput } from './approvalRules';
import {
  APPROVALS_BY_STATUS_INDEX,
  type ApprovalRecord,
  type ApprovalStatus,
  type RequestedRole,
} from './types';

export interface ApprovalDeps {
  docClient: DocClientLike;
  cognito: Pick<CognitoIdentityProviderClient, 'send'>;
  tableName: string;
  userPoolId: string;
}

type ApprovalKey = Pick<ApprovalRecord, 'userId' | 'requestedRole'>;

function isConditionFailure(err: unknown): err is Error & { Item?: unknown } {
  return err instanceof Error && err.name === 'ConditionalCheckFailedException';
}

export async function submitApproval(
  deps: ApprovalDeps,
  applicant: { userId: string; email: string },
  input: SubmitInput,
): Promise<ApprovalRecord> {
  const record: ApprovalRecord = {
    ...input,
    userId: applicant.userId,
    applicantEmail: applicant.email,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };

  try {
    await deps.docClient.send(
      new PutCommand({
        TableName: deps.tableName,
        Item: record,
        ConditionExpression: 'attribute_not_exists(userId) OR #status = :rejected',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':rejected': 'REJECTED' },
      }),
    );
  } catch (err) {
    if (isConditionFailure(err)) {
      throw new ConflictError('You already have an application for this role');
    }
    throw err;
  }
  return record;
}

export async function listByUser(deps: ApprovalDeps, userId: string): Promise<ApprovalRecord[]> {
  // At most one item per role, so this always fits in one page.
  const { Items } = await deps.docClient.send(
    new QueryCommand({
      TableName: deps.tableName,
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
    }),
  );
  return (Items ?? []) as ApprovalRecord[];
}

/** Oldest first, so applications are reviewed in the order they arrived. */
export async function listByStatus(
  deps: ApprovalDeps,
  status: ApprovalStatus,
): Promise<ApprovalRecord[]> {
  // shortcut: first page only (1 MB, over a thousand applications), add a cursor when a queue gets that long.
  const { Items } = await deps.docClient.send(
    new QueryCommand({
      TableName: deps.tableName,
      IndexName: APPROVALS_BY_STATUS_INDEX,
      KeyConditionExpression: '#status = :status',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': status },
    }),
  );
  return (Items ?? []) as ApprovalRecord[];
}

/** Moves PENDING to a decision. The condition makes a second or simultaneous decision fail. */
async function decide(
  deps: ApprovalDeps,
  key: ApprovalKey,
  decision: { status: 'APPROVED' | 'REJECTED'; adminId: string; reason?: string },
): Promise<ApprovalRecord> {
  try {
    const { Attributes } = await deps.docClient.send(
      new UpdateCommand({
        TableName: deps.tableName,
        Key: key,
        ConditionExpression: '#status = :pending',
        UpdateExpression:
          'SET #status = :status, reviewedByAdminId = :adminId, reviewedAt = :now' +
          (decision.reason ? ', rejectionReason = :reason' : ''),
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':pending': 'PENDING',
          ':status': decision.status,
          ':adminId': decision.adminId,
          ':now': new Date().toISOString(),
          ...(decision.reason ? { ':reason': decision.reason } : {}),
        },
        ReturnValues: 'ALL_NEW',
        ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
      }),
    );
    return Attributes as ApprovalRecord;
  } catch (err) {
    if (isConditionFailure(err)) {
      if (!err.Item) throw new NotFoundError('Application not found');
      throw new ConflictError('This application has already been reviewed');
    }
    throw err;
  }
}

export async function approve(
  deps: ApprovalDeps,
  userId: string,
  requestedRole: RequestedRole,
  adminId: string,
): Promise<ApprovalRecord> {
  const key = { userId, requestedRole };
  const record = await decide(deps, key, { status: 'APPROVED', adminId });

  try {
    await deps.cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: deps.userPoolId,
        Username: userId,
        GroupName: requestedRole,
      }),
    );
  } catch (err) {
    // The role was not granted: put the application back in the queue so it can be approved again.
    await deps.docClient.send(
      new UpdateCommand({
        TableName: deps.tableName,
        Key: key,
        UpdateExpression: 'SET #status = :pending REMOVE reviewedByAdminId, reviewedAt',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':pending': 'PENDING' },
      }),
    );
    throw err;
  }
  return record;
}

export function reject(
  deps: ApprovalDeps,
  userId: string,
  requestedRole: RequestedRole,
  adminId: string,
  reason: string,
): Promise<ApprovalRecord> {
  return decide(deps, { userId, requestedRole }, { status: 'REJECTED', adminId, reason });
}
