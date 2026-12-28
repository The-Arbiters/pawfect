import { PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import type { DocClientLike } from '../../../booking/core/db';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/errors';
import { isConditionFailure } from '../dynamoErrors';
import type { ReportInput } from './communityRules';
import {
  REPORTS_BY_REPORTER_INDEX,
  REPORTS_BY_STATUS_INDEX,
  type LostFoundReport,
  type PublicReport,
  type ReportStatus,
} from './types';

export interface LostFoundDeps {
  docClient: DocClientLike;
  lostFoundTable: string;
}

export async function createReport(
  deps: LostFoundDeps,
  reporterId: string,
  input: ReportInput,
): Promise<LostFoundReport> {
  const report: LostFoundReport = {
    ...input,
    reportId: ulid(),
    reporterId,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  await deps.docClient.send(new PutCommand({ TableName: deps.lostFoundTable, Item: report }));
  return report;
}

async function queryNewestFirst(
  deps: LostFoundDeps,
  indexName: string,
  attribute: string,
  value: string,
): Promise<LostFoundReport[]> {
  // shortcut: newest 200 only, add a cursor when the board gets that busy.
  const { Items } = await deps.docClient.send(
    new QueryCommand({
      TableName: deps.lostFoundTable,
      IndexName: indexName,
      KeyConditionExpression: '#key = :value',
      ExpressionAttributeNames: { '#key': attribute },
      ExpressionAttributeValues: { ':value': value },
      ScanIndexForward: false,
      Limit: 200,
    }),
  );
  return (Items ?? []) as LostFoundReport[];
}

export const listByStatus = (deps: LostFoundDeps, status: ReportStatus) =>
  queryNewestFirst(deps, REPORTS_BY_STATUS_INDEX, 'status', status);

export const listByReporter = (deps: LostFoundDeps, reporterId: string) =>
  queryNewestFirst(deps, REPORTS_BY_REPORTER_INDEX, 'reporterId', reporterId);

/** Lists fields one by one, so a new private field is never published by accident. */
export async function listPublic(deps: LostFoundDeps): Promise<PublicReport[]> {
  const reports = await listByStatus(deps, 'PUBLISHED');
  return reports.map((r) => ({
    reportId: r.reportId,
    type: r.type,
    petName: r.petName,
    location: r.location,
    contact: r.contact,
    description: r.description,
    photoPath: r.photoPath,
    createdAt: r.createdAt,
  }));
}

/** Moves a report to `to` only from one of the `from` statuses, and only by its owner if given. */
async function changeStatus(
  deps: LostFoundDeps,
  reportId: string,
  change: {
    from: ReportStatus[];
    to: ReportStatus;
    ownerId?: string;
    set?: Record<string, string>;
  },
): Promise<LostFoundReport> {
  const extra = Object.entries(change.set ?? {});
  const from = change.from.map((status, i) => [`:from${i}`, status] as const);
  try {
    const { Attributes } = await deps.docClient.send(
      new UpdateCommand({
        TableName: deps.lostFoundTable,
        Key: { reportId },
        ConditionExpression:
          `#status IN (${from.map(([name]) => name).join(', ')})` +
          (change.ownerId ? ' AND reporterId = :ownerId' : ''),
        UpdateExpression: ['SET #status = :to', ...extra.map(([k]) => `${k} = :${k}`)].join(', '),
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':to': change.to,
          ...Object.fromEntries(from),
          ...Object.fromEntries(extra.map(([k, v]) => [`:${k}`, v])),
          ...(change.ownerId ? { ':ownerId': change.ownerId } : {}),
        },
        ReturnValues: 'ALL_NEW',
        ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
      }),
    );
    return Attributes as LostFoundReport;
  } catch (err) {
    if (!isConditionFailure(err)) throw err;
    if (!err.Item) throw new NotFoundError('Report not found');
    // The raw exception carries low-level attribute values, for example { S: 'user-1' }.
    const owner = err.Item.reporterId as string | { S?: string } | undefined;
    const reporterId = typeof owner === 'object' ? owner.S : owner;
    if (change.ownerId && reporterId !== change.ownerId) {
      throw new ForbiddenError('Only the reporter can close this report');
    }
    throw new ConflictError('This report was already updated. Reload the page.');
  }
}

const review = (adminId: string) => ({
  reviewedByAdminId: adminId,
  reviewedAt: new Date().toISOString(),
});

export const publish = (deps: LostFoundDeps, reportId: string, adminId: string) =>
  changeStatus(deps, reportId, { from: ['PENDING'], to: 'PUBLISHED', set: review(adminId) });

/** Also takes down a report that is already public. */
export const reject = (deps: LostFoundDeps, reportId: string, adminId: string, reason: string) =>
  changeStatus(deps, reportId, {
    from: ['PENDING', 'PUBLISHED'],
    to: 'REJECTED',
    set: { ...review(adminId), rejectionReason: reason },
  });

/** `ownerId` is left out for admins, who can close any report. */
export const resolve = (deps: LostFoundDeps, reportId: string, ownerId?: string) =>
  changeStatus(deps, reportId, { from: ['PENDING', 'PUBLISHED'], to: 'RESOLVED', ownerId });
