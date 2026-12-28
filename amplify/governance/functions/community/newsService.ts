import {
  DeleteCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import type { DocClientLike } from '../../../booking/core/db';
import { NotFoundError } from '../../../shared/errors';
import { isConditionFailure } from '../dynamoErrors';
import type { NewsInput } from './communityRules';
import { NEWS_BY_TYPE_INDEX, NEWS_TYPES, type NewsItem } from './types';

export interface NewsDeps {
  docClient: DocClientLike;
  newsTable: string;
}

/** News and events together, newest first. */
export async function listNews(deps: NewsDeps): Promise<NewsItem[]> {
  // shortcut: newest 100 of each type, add a cursor when there are more.
  const pages = await Promise.all(
    NEWS_TYPES.map((type) =>
      deps.docClient.send(
        new QueryCommand({
          TableName: deps.newsTable,
          IndexName: NEWS_BY_TYPE_INDEX,
          KeyConditionExpression: '#type = :type',
          ExpressionAttributeNames: { '#type': 'type' },
          ExpressionAttributeValues: { ':type': type },
          ScanIndexForward: false,
          Limit: 100,
        }),
      ),
    ),
  );
  return pages
    .flatMap((page) => (page.Items ?? []) as NewsItem[])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createNews(deps: NewsDeps, input: NewsInput): Promise<NewsItem> {
  const item: NewsItem = { ...input, newsId: ulid(), createdAt: new Date().toISOString() };
  await deps.docClient.send(new PutCommand({ TableName: deps.newsTable, Item: item }));
  return item;
}

export async function updateNews(
  deps: NewsDeps,
  newsId: string,
  input: NewsInput,
): Promise<NewsItem> {
  const fields = Object.entries(input);
  try {
    const { Attributes } = await deps.docClient.send(
      new UpdateCommand({
        TableName: deps.newsTable,
        Key: { newsId },
        ConditionExpression: 'attribute_exists(newsId)',
        UpdateExpression: `SET ${fields.map(([k]) => `#${k} = :${k}`).join(', ')}`,
        ExpressionAttributeNames: Object.fromEntries(fields.map(([k]) => [`#${k}`, k])),
        ExpressionAttributeValues: Object.fromEntries(fields.map(([k, v]) => [`:${k}`, v])),
        ReturnValues: 'ALL_NEW',
      }),
    );
    return Attributes as NewsItem;
  } catch (err) {
    if (isConditionFailure(err)) throw new NotFoundError('Post not found');
    throw err;
  }
}

export async function deleteNews(deps: NewsDeps, newsId: string): Promise<void> {
  await deps.docClient.send(new DeleteCommand({ TableName: deps.newsTable, Key: { newsId } }));
}
