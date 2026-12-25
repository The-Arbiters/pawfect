import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { TableEnvKey } from './constants';

export type DocClientLike = Pick<DynamoDBDocumentClient, 'send'>;

export interface RepoDeps {
  docClient?: DocClientLike;
  tableName?: string;
}

let cachedDocClient: DynamoDBDocumentClient | undefined;

export function getDocClient(): DynamoDBDocumentClient {
  if (!cachedDocClient) {
    const lowLevelClient = new DynamoDBClient({});
    cachedDocClient = DynamoDBDocumentClient.from(lowLevelClient, {
      marshallOptions: {
        removeUndefinedValues: true,
      },
    });
  }
  return cachedDocClient;
}

export function getTableName(envKey: TableEnvKey): string {
  const value = process.env[envKey];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required DynamoDB table environment variable: ${envKey}`);
  }
  return value;
}

export function resolveRepoDeps(
  envKey: TableEnvKey,
  deps?: RepoDeps,
): { docClient: DocClientLike; tableName: string } {
  return {
    docClient: deps?.docClient ?? getDocClient(),
    tableName: deps?.tableName ?? getTableName(envKey),
  };
}