/**
 * Unit tests for the public Education page's API client
 * (frontend/lib/api/education.ts).
 *
 * The client imports the generated root amplify_outputs.json, which is never
 * committed. Each test therefore bundles the real client in memory with a
 * made-up outputs object. fetch is replaced, so no network is used.
 */
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EDUCATION_CATEGORIES } from '../../lib/educationRules';
import { EDUCATION_ROUTES } from '../../lib/educationHandlers';

const CLIENT_PATH = fileURLToPath(new URL('../../../../../../frontend/lib/api/education.ts', import.meta.url));
const API_URL = 'https://api.example.test';

/** The parts of the client these tests use. */
interface EducationClient {
  EDUCATION_CATEGORIES: readonly string[];
  getEducationApiUrl(): string | undefined;
  listPublishedArticles(query?: { category?: string; q?: string }): Promise<unknown>;
}

async function loadClient(outputs: unknown): Promise<EducationClient> {
  const result = await build({
    entryPoints: [CLIENT_PATH],
    bundle: true,
    write: false,
    format: 'esm',
    logLevel: 'silent',
    plugins: [
      {
        name: 'fake-amplify-outputs',
        setup(pluginBuild) {
          pluginBuild.onResolve({ filter: /amplify_outputs\.json$/ }, (args) => ({
            path: args.path,
            namespace: 'fake-outputs',
          }));
          pluginBuild.onLoad({ filter: /.*/, namespace: 'fake-outputs' }, () => ({
            contents: JSON.stringify(outputs),
            loader: 'json',
          }));
        },
      },
    ],
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return (await import(/* @vite-ignore */ `data:text/javascript;base64,${code}`)) as EducationClient;
}

function stubFetch(respond: () => Promise<Response>) {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => respond());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const emptyList = () => Promise.resolve(Response.json({ articles: [], suggestedCategories: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getEducationApiUrl', () => {
  it('reads custom.apiUrl and removes trailing slashes and spaces', async () => {
    const client = await loadClient({ custom: { apiUrl: ` ${API_URL}/ ` } });
    expect(client.getEducationApiUrl()).toBe(API_URL);
  });

  it.each([
    ['no custom section', {}],
    ['no apiUrl', { custom: { education: { apiUrl: 'https://old.example.test' } } }],
    ['a blank apiUrl', { custom: { apiUrl: '  ' } }],
    ['a non-string apiUrl', { custom: { apiUrl: 42 } }],
  ])('is undefined with %s', async (_label, outputs) => {
    const client = await loadClient(outputs);
    expect(client.getEducationApiUrl()).toBeUndefined();
  });
});

describe('listPublishedArticles', () => {
  it('calls the public list route the backend registers', async () => {
    const fetchMock = stubFetch(emptyList);
    const client = await loadClient({ custom: { apiUrl: `${API_URL}/` } });
    await client.listPublishedArticles();
    const [method, path] = EDUCATION_ROUTES.LIST_PUBLISHED.split(' ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}${path}`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe(method);
  });

  it('adds the category and the trimmed search text', async () => {
    const fetchMock = stubFetch(emptyList);
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await client.listPublishedArticles({ category: 'VACCINATION', q: ' puppy care ' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/v1/education?category=VACCINATION&q=puppy+care`);
  });

  it('fails with NOT_CONFIGURED, without a request, when there is no URL', async () => {
    const fetchMock = stubFetch(emptyList);
    const client = await loadClient({});
    await expect(client.listPublishedArticles()).rejects.toMatchObject({ code: 'NOT_CONFIGURED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['HTTP', () => Promise.resolve(new Response('{}', { status: 500 }))],
    ['NETWORK', () => Promise.reject(new TypeError('offline'))],
    ['INVALID_RESPONSE', () => Promise.resolve(Response.json({ unexpected: true }))],
  ])('keeps the %s error code', async (code, respond) => {
    stubFetch(respond);
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await expect(client.listPublishedArticles()).rejects.toMatchObject({ code });
  });
});

describe('categories', () => {
  it('match the backend list exactly', async () => {
    const client = await loadClient({});
    expect(client.EDUCATION_CATEGORIES).toEqual(EDUCATION_CATEGORIES);
  });
});
