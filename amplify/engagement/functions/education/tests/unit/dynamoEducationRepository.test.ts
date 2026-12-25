/**
 * Unit tests for the DynamoDB Education repository.
 *
 * A fake document client (defined below, test-only) records every command and
 * returns queued responses. The command objects are the real lib-dynamodb
 * classes, but building one is plain JavaScript: no AWS, network or
 * credentials are used. Only `describe`, `it` and `expect` are used from Vitest.
 */
import { describe, expect, it } from 'vitest';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { EducationArticle } from '../../lib/educationRepository';
import { ARTICLE_STATUSES } from '../../lib/educationRules';
import {
  CATEGORY_CREATED_AT_ATTRIBUTE,
  DynamoEducationRepository,
  EDUCATION_STATUS_CATEGORY_INDEX,
  MalformedEducationRecordError,
  buildCategoryCreatedAt,
  type EducationDocumentClient,
} from '../../lib/dynamoEducationRepository';

// Compile-time check only: a real DynamoDBDocumentClient must fit the injected
// client type. Nothing is created at runtime.
const realClientFits: (client: DynamoDBDocumentClient) => EducationDocumentClient = (client) => client;
void realClientFits;

// ─── Test doubles ─────────────────────────────────────────────────────────────

/**
 * Records every command sent and answers with queued responses in order.
 * A queued Error is thrown instead of returned, to imitate an AWS failure.
 * If a test forgets to queue a response, send fails loudly.
 */
class FakeDocumentClient {
  readonly sent: unknown[] = [];
  private readonly responses: unknown[] = [];

  respondWith(...responses: unknown[]): this {
    this.responses.push(...responses);
    return this;
  }

  // `any` is required so this method fits the SDK's generic `send` signature.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async send(command: unknown): Promise<any> {
    this.sent.push(command);
    if (this.responses.length === 0) {
      throw new Error('FakeDocumentClient: no response queued for this command');
    }
    const next = this.responses.shift();
    if (next instanceof Error) throw next;
    return next;
  }
}

const TABLE = 'EducationArticle-test';
const T1 = '2026-12-01T09:00:00.000Z';
const T2 = '2026-12-02T09:00:00.000Z';

/** A complete, valid article. */
function article(overrides: Partial<EducationArticle> = {}): EducationArticle {
  return {
    contentId: 'article-1',
    status: 'PUBLISHED',
    topicCategory: 'VACCINATION',
    title: 'Core vaccines for puppies',
    body: 'Full guide body.',
    excerpt: 'Short summary',
    authorName: 'Example Author',
    authorRole: 'Veterinarian',
    imageUrl: 'https://example.com/vaccines.jpg',
    readTimeMinutes: 5,
    managedByAdminId: 'admin-a',
    createdAt: T1,
    updatedAt: T2,
    ...overrides,
  };
}

/** The same article as DynamoDB would return it: with the helper sort key. */
function storedItem(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const a = article();
  return {
    ...a,
    [CATEGORY_CREATED_AT_ATTRIBUTE]: buildCategoryCreatedAt(a.topicCategory, a.createdAt),
    ...overrides,
  };
}

/** A copy of the item with one attribute removed. */
function without(item: Record<string, unknown>, field: string): Record<string, unknown> {
  const copy = { ...item };
  delete copy[field];
  return copy;
}

function setup(indexName?: string): { repository: DynamoEducationRepository; client: FakeDocumentClient } {
  const client = new FakeDocumentClient();
  const repository = new DynamoEducationRepository({ client, tableName: TABLE, indexName });
  return { repository, client };
}

/** The input of the n-th sent command, after checking its type. */
function getInput(client: FakeDocumentClient, index = 0) {
  const command = client.sent[index];
  expect(command).toBeInstanceOf(GetCommand);
  return (command as GetCommand).input;
}

function putInput(client: FakeDocumentClient, index = 0) {
  const command = client.sent[index];
  expect(command).toBeInstanceOf(PutCommand);
  return (command as PutCommand).input;
}

function queryInput(client: FakeDocumentClient, index = 0) {
  const command = client.sent[index];
  expect(command).toBeInstanceOf(QueryCommand);
  return (command as QueryCommand).input;
}

/** Runs the promise and returns the error it rejected with (fails if it resolved). */
async function caughtError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject, but it resolved.');
}

function awsError(name: string): Error {
  const error = new Error(`${name} from AWS`);
  error.name = name;
  return error;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('buildCategoryCreatedAt', () => {
  it('joins category and createdAt with "#"', () => {
    expect(buildCategoryCreatedAt('SURGICAL', T1)).toBe(`SURGICAL#${T1}`);
  });
});

describe('constructor', () => {
  for (const tableName of ['', '   ']) {
    it(`rejects a blank table name (${JSON.stringify(tableName)})`, () => {
      expect(() => new DynamoEducationRepository({ client: new FakeDocumentClient(), tableName })).toThrow(
        'tableName is required',
      );
    });
  }

  it('rejects a blank index name', () => {
    expect(
      () => new DynamoEducationRepository({ client: new FakeDocumentClient(), tableName: TABLE, indexName: ' ' }),
    ).toThrow('indexName must not be blank');
  });

  it('sends nothing when created', () => {
    const { client } = setup();
    expect(client.sent).toHaveLength(0);
  });
});

describe('get', () => {
  it('returns the stored article', async () => {
    const { repository, client } = setup();
    client.respondWith({ Item: storedItem() });

    expect(await repository.get('article-1')).toEqual(article());
  });

  it('sends a strongly consistent GetCommand for the contentId on the table', async () => {
    const { repository, client } = setup();
    client.respondWith({ Item: storedItem() });

    await repository.get('article-1');

    expect(client.sent).toHaveLength(1);
    expect(getInput(client)).toEqual({ TableName: TABLE, Key: { contentId: 'article-1' }, ConsistentRead: true });
  });

  it('returns undefined when the article does not exist', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    expect(await repository.get('missing')).toBeUndefined();
  });

  it('removes the helper sort key and unknown attributes', async () => {
    const { repository, client } = setup();
    client.respondWith({ Item: storedItem({ legacyField: 'x', internalNote: 42 }) });

    const result = await repository.get('article-1');

    expect(result).toEqual(article());
    expect(result).not.toHaveProperty(CATEGORY_CREATED_AT_ATTRIBUTE);
    expect(result).not.toHaveProperty('legacyField');
    expect(result).not.toHaveProperty('internalNote');
  });

  it('returns a fresh object each time', async () => {
    const { repository, client } = setup();
    const item = storedItem();
    client.respondWith({ Item: item }, { Item: item });

    const first = (await repository.get('article-1'))!;
    first.title = 'Changed by the caller';
    const second = (await repository.get('article-1'))!;

    expect(second.title).toBe('Core vaccines for puppies');
    expect(item.title).toBe('Core vaccines for puppies');
  });

  it('accepts an article with only the required fields', async () => {
    const { repository, client } = setup();
    let item = storedItem();
    for (const field of ['excerpt', 'authorName', 'authorRole', 'imageUrl', 'readTimeMinutes']) {
      item = without(item, field);
    }
    client.respondWith({ Item: item });

    const result = await repository.get('article-1');

    expect(result).toEqual({
      contentId: 'article-1',
      status: 'PUBLISHED',
      topicCategory: 'VACCINATION',
      title: 'Core vaccines for puppies',
      body: 'Full guide body.',
      managedByAdminId: 'admin-a',
      createdAt: T1,
      updatedAt: T2,
    });
  });

  for (const [label, value] of [
    ['null', null],
    ['an empty string', ''],
    ['blank text', '   '],
  ] as const) {
    it(`leaves out optional text fields stored as ${label}`, async () => {
      const { repository, client } = setup();
      client.respondWith({
        Item: storedItem({ excerpt: value, authorName: value, authorRole: value, imageUrl: value }),
      });

      const result = await repository.get('article-1');

      for (const field of ['excerpt', 'authorName', 'authorRole', 'imageUrl']) {
        expect(result).not.toHaveProperty(field);
      }
    });
  }

  it('leaves out readTimeMinutes stored as null', async () => {
    const { repository, client } = setup();
    client.respondWith({ Item: storedItem({ readTimeMinutes: null }) });

    expect(await repository.get('article-1')).not.toHaveProperty('readTimeMinutes');
  });

  it('passes AWS errors through unchanged', async () => {
    const { repository, client } = setup();
    const error = awsError('ResourceNotFoundException');
    client.respondWith(error);

    expect(await caughtError(repository.get('article-1'))).toBe(error);
  });
});

describe('malformed records (read through get)', () => {
  async function readMalformed(item: Record<string, unknown>): Promise<MalformedEducationRecordError> {
    const { repository, client } = setup();
    client.respondWith({ Item: item });
    const error = await caughtError(repository.get('article-1'));
    expect(error).toBeInstanceOf(MalformedEducationRecordError);
    return error as MalformedEducationRecordError;
  }

  for (const field of ['title', 'body', 'managedByAdminId', 'createdAt', 'updatedAt', 'status', 'topicCategory']) {
    it(`rejects a record with no ${field}`, async () => {
      const error = await readMalformed(without(storedItem(), field));
      expect(error.field).toBe(field);
      expect(error.contentId).toBe('article-1');
    });
  }

  for (const [label, value] of [
    ['blank', '  '],
    ['a number', 7],
  ] as const) {
    it(`rejects a record whose title is ${label}`, async () => {
      const error = await readMalformed(storedItem({ title: value }));
      expect(error.field).toBe('title');
    });
  }

  it('rejects a record with no contentId and reports no contentId', async () => {
    const error = await readMalformed(without(storedItem(), 'contentId'));
    expect(error.field).toBe('contentId');
    expect(error.contentId).toBeUndefined();
  });

  for (const status of ['DRAFT', 'published']) {
    it(`rejects the unknown status "${status}"`, async () => {
      const error = await readMalformed(storedItem({ status }));
      expect(error.field).toBe('status');
    });
  }

  it('rejects an unknown topic category', async () => {
    const error = await readMalformed(storedItem({ topicCategory: 'GROOMING' }));
    expect(error.field).toBe('topicCategory');
  });

  it('rejects an optional text field that is not text', async () => {
    const error = await readMalformed(storedItem({ excerpt: 42 }));
    expect(error.field).toBe('excerpt');
  });

  for (const value of [0, -1, 1.5, '5']) {
    it(`rejects readTimeMinutes ${JSON.stringify(value)}`, async () => {
      const error = await readMalformed(storedItem({ readTimeMinutes: value }));
      expect(error.field).toBe('readTimeMinutes');
    });
  }

  it('names the contentId and field but never exposes article content', async () => {
    const error = await readMalformed(
      storedItem({ title: 'SECRET-TITLE', body: 'SECRET-BODY', managedByAdminId: 'SECRET-ADMIN', status: 'BROKEN' }),
    );

    expect(error.name).toBe('MalformedEducationRecordError');
    expect(error.message).toContain('article-1');
    expect(error.message).toContain('status');
    expect(error.message).not.toContain('SECRET');
    expect(error.message).not.toContain('BROKEN');
  });
});

describe('put', () => {
  it('writes every field plus the helper sort key to the table', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    await repository.put(article());

    expect(client.sent).toHaveLength(1);
    expect(putInput(client)).toEqual({
      TableName: TABLE,
      Item: { ...article(), categoryCreatedAt: `VACCINATION#${T1}` },
    });
  });

  it('replaces the whole item: no condition is attached', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    await repository.put(article());

    const input = putInput(client);
    expect(input.ConditionExpression).toBeUndefined();
    expect(input.ExpressionAttributeNames).toBeUndefined();
  });

  it('leaves out optional fields that are undefined', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    await repository.put(
      article({
        excerpt: undefined,
        authorName: undefined,
        authorRole: undefined,
        imageUrl: undefined,
        readTimeMinutes: undefined,
      }),
    );

    const item = putInput(client).Item!;
    for (const field of ['excerpt', 'authorName', 'authorRole', 'imageUrl', 'readTimeMinutes']) {
      expect(Object.keys(item)).not.toContain(field);
    }
    expect(Object.values(item)).not.toContain(undefined);
  });

  it('builds the sort key from the current category, so an edit moves the article', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    await repository.put(article({ topicCategory: 'MATERNITY', updatedAt: '2026-12-05T09:00:00.000Z' }));

    expect(putInput(client).Item!.categoryCreatedAt).toBe(`MATERNITY#${T1}`);
  });

  it('does not change the article passed in', async () => {
    const { repository, client } = setup();
    client.respondWith({});
    const input = article();

    await repository.put(input);

    expect(input).toEqual(article());
    expect(input).not.toHaveProperty(CATEGORY_CREATED_AT_ATTRIBUTE);
  });

  it('does not store unknown properties that are on the object at runtime', async () => {
    const { repository, client } = setup();
    client.respondWith({});

    await repository.put({ ...article(), sneaky: 'x' } as EducationArticle);

    expect(putInput(client).Item).not.toHaveProperty('sneaky');
  });

  it('refuses to write an article that would be malformed, and sends nothing', async () => {
    const { repository, client } = setup();

    const error = await caughtError(repository.put(article({ status: 'DRAFT' as never })));

    expect(error).toBeInstanceOf(MalformedEducationRecordError);
    expect((error as MalformedEducationRecordError).field).toBe('status');
    expect(client.sent).toHaveLength(0);
  });

  it('passes AWS errors through unchanged', async () => {
    const { repository, client } = setup();
    const error = awsError('ConditionalCheckFailedException');
    client.respondWith(error);

    expect(await caughtError(repository.put(article()))).toBe(error);
  });

  it('round trip: what put writes, get reads back as the same article', async () => {
    const { repository, client } = setup();
    client.respondWith({});
    await repository.put(article());

    client.respondWith({ Item: putInput(client).Item });

    expect(await repository.get('article-1')).toEqual(article());
  });
});

describe('listByStatus', () => {
  it('queries the index by status using #status (a reserved word)', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] });

    await repository.listByStatus('PUBLISHED');

    expect(queryInput(client)).toEqual({
      TableName: TABLE,
      IndexName: EDUCATION_STATUS_CATEGORY_INDEX,
      KeyConditionExpression: '#status = :status',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': 'PUBLISHED' },
    });
  });

  it('adds a category prefix that ends with "#"', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] });

    await repository.listByStatus('ARCHIVED', 'EMERGENCY_NUTRITION');

    expect(queryInput(client)).toEqual({
      TableName: TABLE,
      IndexName: EDUCATION_STATUS_CATEGORY_INDEX,
      KeyConditionExpression: '#status = :status AND begins_with(#sk, :prefix)',
      ExpressionAttributeNames: { '#status': 'status', '#sk': 'categoryCreatedAt' },
      ExpressionAttributeValues: { ':status': 'ARCHIVED', ':prefix': 'EMERGENCY_NUTRITION#' },
    });
  });

  it('does not ask for strong consistency or a start key on the first page', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] });

    await repository.listByStatus('PUBLISHED');

    const input = queryInput(client);
    expect(input.ConsistentRead).toBeUndefined();
    expect(Object.keys(input)).not.toContain('ExclusiveStartKey');
  });

  it('uses a custom index name when one is given', async () => {
    const { repository, client } = setup('Custom-Index');
    client.respondWith({ Items: [] });

    await repository.listByStatus('PUBLISHED');

    expect(queryInput(client).IndexName).toBe('Custom-Index');
  });

  it('returns clean articles without the helper sort key', async () => {
    const { repository, client } = setup();
    client.respondWith({
      Items: [storedItem(), storedItem({ contentId: 'article-2', topicCategory: 'SURGICAL' })],
    });

    const result = await repository.listByStatus('PUBLISHED');

    expect(result).toEqual([article(), article({ contentId: 'article-2', topicCategory: 'SURGICAL' })]);
    for (const a of result) expect(a).not.toHaveProperty(CATEGORY_CREATED_AT_ATTRIBUTE);
  });

  it('returns an empty list when nothing matches (Items empty or missing)', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] }, {});

    expect(await repository.listByStatus('PUBLISHED')).toEqual([]);
    expect(await repository.listByStatus('PUBLISHED')).toEqual([]);
  });

  it('reads every page, starting each one at the previous LastEvaluatedKey', async () => {
    const { repository, client } = setup();
    const key1 = { contentId: 'a', status: 'PUBLISHED', categoryCreatedAt: `VACCINATION#${T1}` };
    const key2 = { contentId: 'b', status: 'PUBLISHED', categoryCreatedAt: `VACCINATION#${T2}` };
    client.respondWith(
      { Items: [storedItem({ contentId: 'a' })], LastEvaluatedKey: key1 },
      { Items: [storedItem({ contentId: 'b' })], LastEvaluatedKey: key2 },
      { Items: [storedItem({ contentId: 'c' })] },
    );

    const result = await repository.listByStatus('PUBLISHED', 'VACCINATION');

    expect(result.map((a) => a.contentId)).toEqual(['a', 'b', 'c']);
    expect(client.sent).toHaveLength(3);
    expect(queryInput(client, 1).ExclusiveStartKey).toEqual(key1);
    expect(queryInput(client, 2).ExclusiveStartKey).toEqual(key2);
    // Every page repeats the same query; only the start key changes.
    for (const index of [1, 2]) {
      expect(queryInput(client, index).KeyConditionExpression).toBe(queryInput(client, 0).KeyConditionExpression);
      expect(queryInput(client, index).ExpressionAttributeValues).toEqual(
        queryInput(client, 0).ExpressionAttributeValues,
      );
    }
  });

  it('keeps reading past an empty page that still has a LastEvaluatedKey', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [], LastEvaluatedKey: { contentId: 'x' } }, { Items: [storedItem()] });

    expect(await repository.listByStatus('PUBLISHED')).toEqual([article()]);
    expect(client.sent).toHaveLength(2);
  });

  it('throws MalformedEducationRecordError instead of skipping a bad record', async () => {
    const { repository, client } = setup();
    client.respondWith(
      { Items: [storedItem()], LastEvaluatedKey: { contentId: 'article-1' } },
      { Items: [storedItem({ contentId: 'bad-1', topicCategory: 'UNKNOWN' })] },
    );

    const error = await caughtError(repository.listByStatus('PUBLISHED'));

    expect(error).toBeInstanceOf(MalformedEducationRecordError);
    expect((error as MalformedEducationRecordError).contentId).toBe('bad-1');
  });

  it('passes AWS errors through unchanged, even on a later page', async () => {
    const { repository, client } = setup();
    const error = awsError('ProvisionedThroughputExceededException');
    client.respondWith({ Items: [storedItem()], LastEvaluatedKey: { contentId: 'article-1' } }, error);

    expect(await caughtError(repository.listByStatus('PUBLISHED'))).toBe(error);
  });
});

describe('listAll', () => {
  it('runs one index query per status and returns all of them together', async () => {
    const { repository, client } = setup();
    client.respondWith(
      { Items: [storedItem({ contentId: 'p1' })] },
      { Items: [storedItem({ contentId: 'a1', status: 'ARCHIVED' })] },
    );

    const result = await repository.listAll();

    expect(client.sent).toHaveLength(ARTICLE_STATUSES.length);
    ARTICLE_STATUSES.forEach((status, index) => {
      const input = queryInput(client, index);
      expect(input.IndexName).toBe(EDUCATION_STATUS_CATEGORY_INDEX);
      expect(input.KeyConditionExpression).toBe('#status = :status');
      expect(input.ExpressionAttributeValues).toEqual({ ':status': status });
    });
    expect(result).toEqual([
      article({ contentId: 'p1' }),
      article({ contentId: 'a1', status: 'ARCHIVED' }),
    ]);
  });

  it('reads every page of every status', async () => {
    const { repository, client } = setup();
    client.respondWith(
      { Items: [storedItem({ contentId: 'p1' })], LastEvaluatedKey: { contentId: 'p1' } },
      { Items: [storedItem({ contentId: 'p2' })] },
      { Items: [storedItem({ contentId: 'a1', status: 'ARCHIVED' })], LastEvaluatedKey: { contentId: 'a1' } },
      { Items: [storedItem({ contentId: 'a2', status: 'ARCHIVED' })] },
    );

    const result = await repository.listAll();

    expect(result.map((a) => a.contentId)).toEqual(['p1', 'p2', 'a1', 'a2']);
    expect(client.sent).toHaveLength(4);
    expect(queryInput(client, 1).ExclusiveStartKey).toEqual({ contentId: 'p1' });
    expect(queryInput(client, 3).ExclusiveStartKey).toEqual({ contentId: 'a1' });
  });

  it('returns an empty list for an empty table', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] }, { Items: [] });

    expect(await repository.listAll()).toEqual([]);
  });

  it('throws MalformedEducationRecordError for a bad record in any status', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [storedItem()] }, { Items: [storedItem({ contentId: 'bad-2', status: 'ARCHIVED', title: '' })] });

    const error = await caughtError(repository.listAll());

    expect(error).toBeInstanceOf(MalformedEducationRecordError);
    expect((error as MalformedEducationRecordError).contentId).toBe('bad-2');
    expect((error as MalformedEducationRecordError).field).toBe('title');
  });
});

describe('no Scan', () => {
  it('list operations only ever send QueryCommand', async () => {
    const { repository, client } = setup();
    client.respondWith({ Items: [] }, { Items: [] }, { Items: [] }, { Items: [] });

    await repository.listByStatus('PUBLISHED');
    await repository.listByStatus('ARCHIVED', 'SURGICAL');
    await repository.listAll();

    expect(client.sent).toHaveLength(4);
    for (const command of client.sent) {
      expect(command).toBeInstanceOf(QueryCommand);
      expect(command).not.toBeInstanceOf(ScanCommand);
    }
  });
});
