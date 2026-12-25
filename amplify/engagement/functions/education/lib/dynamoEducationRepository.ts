/**
 * Education Hub: DynamoDB implementation of EducationRepository (Member 4).
 *
 * Stores articles in one DynamoDB table (partition key: contentId) and lists
 * them through a global secondary index, so no operation ever needs a Scan.
 *
 *   Index name:     GSI-ByStatusCategory
 *   Partition key:  status             (PUBLISHED | ARCHIVED)
 *   Sort key:       categoryCreatedAt  "<topicCategory>#<createdAt>"
 *   Projection:     ALL
 *
 * The DynamoDB document client and the table name are passed in. This file
 * never creates an AWS client, so unit tests can use a fake one and never
 * touch AWS. The Lambda handler (a later task) creates the real client with
 * DEFAULT document-client settings: in particular it must not turn on
 * `wrapNumbers`, or readTimeMinutes would arrive as an object, not a number.
 */
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
  type QueryCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { EducationArticle, EducationRepository } from './educationRepository';
import {
  ARTICLE_STATUSES,
  EDUCATION_CATEGORIES,
  type ArticleStatus,
  type EducationCategory,
} from './educationRules';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Default name of the status/category index. NEEDS TEAM CONFIRMATION with the table definition. */
export const EDUCATION_STATUS_CATEGORY_INDEX = 'GSI-ByStatusCategory';

/**
 * Internal helper attribute: the index sort key. It is written on every put
 * and removed on every read, so it never reaches the service or the API.
 */
export const CATEGORY_CREATED_AT_ATTRIBUTE = 'categoryCreatedAt';

/** Optional text fields of a stored article. */
const OPTIONAL_TEXT_FIELDS = ['excerpt', 'authorName', 'authorRole', 'imageUrl'] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * The only part of the document client this repository uses: `send`.
 * A real DynamoDBDocumentClient fits this type, and so does a test fake.
 */
export type EducationDocumentClient = Pick<DynamoDBDocumentClient, 'send'>;

export interface DynamoEducationRepositoryOptions {
  client: EducationDocumentClient;
  /** The DynamoDB table name, e.g. read from an environment variable by the handler. */
  tableName: string;
  /** Defaults to EDUCATION_STATUS_CATEGORY_INDEX. */
  indexName?: string;
}

/** A raw item as the document client returns it (attribute name → value). */
type RawItem = Record<string, unknown>;

/**
 * A stored record does not match the EducationArticle contract.
 *
 * The message names only the contentId and the failing FIELD NAME, never any
 * article content, so it is safe to log.
 */
export class MalformedEducationRecordError extends Error {
  /** The affected article ID, or undefined if the record has no usable contentId. */
  readonly contentId: string | undefined;
  /** Name of the first field that failed the check, e.g. "title". */
  readonly field: string;

  constructor(contentId: string | undefined, field: string) {
    const record = contentId === undefined ? 'with no valid contentId' : `"${contentId}"`;
    super(`Education record ${record} is malformed: field "${field}" is missing or invalid.`);
    this.name = 'MalformedEducationRecordError';
    this.contentId = contentId;
    this.field = field;
  }
}

// ─── Public helpers ───────────────────────────────────────────────────────────

/**
 * Builds the index sort key, e.g. "VACCINATION#2026-12-23T10:00:00.000Z".
 * The "#" separator matters: querying with the prefix "VACCINATION#" can
 * never match a different category whose name merely starts with "VACCINATION".
 */
export function buildCategoryCreatedAt(topicCategory: EducationCategory, createdAt: string): string {
  return `${topicCategory}#${createdAt}`;
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class DynamoEducationRepository implements EducationRepository {
  private readonly client: EducationDocumentClient;
  private readonly tableName: string;
  private readonly indexName: string;

  constructor(options: DynamoEducationRepositoryOptions) {
    if (!isNonBlankString(options.tableName)) {
      throw new Error('tableName is required');
    }
    if (options.indexName !== undefined && !isNonBlankString(options.indexName)) {
      throw new Error('indexName must not be blank');
    }
    this.client = options.client;
    this.tableName = options.tableName;
    this.indexName = options.indexName ?? EDUCATION_STATUS_CATEGORY_INDEX;
  }

  /**
   * Reads one article from the base table. ConsistentRead is used so an admin
   * always sees their own latest change (the base table supports it; the
   * index does not).
   */
  async get(contentId: string): Promise<EducationArticle | undefined> {
    const result = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { contentId },
        ConsistentRead: true,
      }),
    );
    return result.Item === undefined ? undefined : fromItem(result.Item);
  }

  /**
   * Creates the article or replaces the whole stored item (no condition), as
   * the interface requires. The article is checked first with the same rules
   * used on read, so a record that would later break listing is never written.
   */
  async put(article: EducationArticle): Promise<void> {
    const item = toItem(article);
    fromItem(item); // throws MalformedEducationRecordError before anything is sent
    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: item,
      }),
    );
  }

  /**
   * Queries the index by status, and by category when one is given, reading
   * every page. Index reads are eventually consistent (DynamoDB does not allow
   * ConsistentRead on a global secondary index).
   */
  async listByStatus(status: ArticleStatus, topicCategory?: EducationCategory): Promise<EducationArticle[]> {
    const input: QueryCommandInput =
      topicCategory === undefined
        ? {
            TableName: this.tableName,
            IndexName: this.indexName,
            // "status" is a DynamoDB reserved word, so it is always written as #status.
            KeyConditionExpression: '#status = :status',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':status': status },
          }
        : {
            TableName: this.tableName,
            IndexName: this.indexName,
            KeyConditionExpression: '#status = :status AND begins_with(#sk, :prefix)',
            ExpressionAttributeNames: { '#status': 'status', '#sk': CATEGORY_CREATED_AT_ATTRIBUTE },
            ExpressionAttributeValues: { ':status': status, ':prefix': `${topicCategory}#` },
          };

    const items = await this.queryAllPages(input);
    return items.map(fromItem);
  }

  /**
   * Every article, whatever its status: one index query per known status.
   * Looping over ARTICLE_STATUSES means a status added later is included
   * automatically. No Scan is used.
   */
  async listAll(): Promise<EducationArticle[]> {
    const all: EducationArticle[] = [];
    for (const status of ARTICLE_STATUSES) {
      all.push(...(await this.listByStatus(status)));
    }
    return all;
  }

  /**
   * Runs a query until DynamoDB stops returning LastEvaluatedKey. A single
   * query page stops at 1 MB, so with long article bodies more than one page
   * is normal. Each next page starts at the previous page's LastEvaluatedKey.
   */
  private async queryAllPages(input: QueryCommandInput): Promise<RawItem[]> {
    const items: RawItem[] = [];
    let startKey: QueryCommandInput['ExclusiveStartKey'] = undefined;

    do {
      const pageInput: QueryCommandInput =
        startKey === undefined ? input : { ...input, ExclusiveStartKey: startKey };
      const page = await this.client.send(new QueryCommand(pageInput));
      items.push(...(page.Items ?? []));
      startKey = page.LastEvaluatedKey;
    } while (startKey !== undefined);

    return items;
  }
}

// ─── Item conversion ──────────────────────────────────────────────────────────

/**
 * Article → DynamoDB item. Copies only the known fields, leaves out optional
 * fields that are undefined (the document client rejects undefined values by
 * default), and adds the index sort key. The input article is not changed.
 */
function toItem(article: EducationArticle): RawItem {
  const item: RawItem = {
    contentId: article.contentId,
    status: article.status,
    topicCategory: article.topicCategory,
    title: article.title,
    body: article.body,
    managedByAdminId: article.managedByAdminId,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    [CATEGORY_CREATED_AT_ATTRIBUTE]: buildCategoryCreatedAt(article.topicCategory, article.createdAt),
  };

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const value = article[field];
    if (value !== undefined) item[field] = value;
  }
  if (article.readTimeMinutes !== undefined) item.readTimeMinutes = article.readTimeMinutes;

  return item;
}

/**
 * DynamoDB item → a NEW EducationArticle object.
 *
 * Only known fields are copied, so the helper attribute (categoryCreatedAt)
 * and any unknown attributes are dropped. Missing, null or blank optional
 * fields are left out, matching the validators ("blank means not supplied").
 * Anything else that breaks the contract throws MalformedEducationRecordError.
 */
function fromItem(item: RawItem): EducationArticle {
  // contentId is checked first, so every later error can name the record.
  const id = readRequiredText(item, 'contentId', undefined);
  const title = readRequiredText(item, 'title', id);
  const body = readRequiredText(item, 'body', id);
  const managedByAdminId = readRequiredText(item, 'managedByAdminId', id);
  const createdAt = readRequiredText(item, 'createdAt', id);
  const updatedAt = readRequiredText(item, 'updatedAt', id);

  const status = item.status;
  if (!isArticleStatus(status)) throw new MalformedEducationRecordError(id, 'status');

  const topicCategory = item.topicCategory;
  if (!isEducationCategory(topicCategory)) throw new MalformedEducationRecordError(id, 'topicCategory');

  const article: EducationArticle = {
    contentId: id,
    status,
    topicCategory,
    title,
    body,
    managedByAdminId,
    createdAt,
    updatedAt,
  };

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const value = readOptionalText(item, field, id);
    if (value !== undefined) article[field] = value;
  }

  const readTimeMinutes = readOptionalReadTime(item, id);
  if (readTimeMinutes !== undefined) article.readTimeMinutes = readTimeMinutes;

  return article;
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isArticleStatus(value: unknown): value is ArticleStatus {
  return typeof value === 'string' && (ARTICLE_STATUSES as readonly string[]).includes(value);
}

function isEducationCategory(value: unknown): value is EducationCategory {
  return typeof value === 'string' && (EDUCATION_CATEGORIES as readonly string[]).includes(value);
}

/** A required field must be a non-blank string. */
function readRequiredText(item: RawItem, field: string, contentId: string | undefined): string {
  const value = item[field];
  if (!isNonBlankString(value)) throw new MalformedEducationRecordError(contentId, field);
  return value;
}

/** An optional text field: absent, null or blank → undefined; any other non-string → malformed. */
function readOptionalText(item: RawItem, field: string, contentId: string): string | undefined {
  const value = item[field];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new MalformedEducationRecordError(contentId, field);
  return value.trim().length === 0 ? undefined : value;
}

/** readTimeMinutes: absent or null → undefined; otherwise a whole number greater than 0. */
function readOptionalReadTime(item: RawItem, contentId: string): number | undefined {
  const value = item.readTimeMinutes;
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new MalformedEducationRecordError(contentId, 'readTimeMinutes');
  }
  return value;
}
