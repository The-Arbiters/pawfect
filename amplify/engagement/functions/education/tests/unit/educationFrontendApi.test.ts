/**
 * Unit tests for the public Education pages' API client
 * (frontend/lib/api/education.ts).
 *
 * The client imports the generated root amplify_outputs.json, which is never
 * committed. Each test therefore bundles the real client in memory with a
 * made-up outputs object. fetch is replaced, so no network is used.
 */
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EDUCATION_CATEGORIES, suggestedCategories } from '../../lib/educationRules';
import { EDUCATION_ROUTES } from '../../lib/educationHandlers';

const CLIENT_PATH = fileURLToPath(new URL('../../../../../../frontend/lib/api/education.ts', import.meta.url));
const API_URL = 'https://api.example.test';

/** The parts of the client these tests use. */
interface EducationClient {
  EDUCATION_CATEGORIES: readonly string[];
  getEducationApiUrl(): string | undefined;
  listPublishedArticles(query?: { category?: string; q?: string }): Promise<unknown>;
  getPublishedArticle(contentId: string, signal?: AbortSignal): Promise<unknown>;
  categoryForSuggestion(topic: string): string | undefined;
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

describe('getPublishedArticle', () => {
  const article = {
    contentId: 'article-1',
    status: 'PUBLISHED',
    topicCategory: 'VACCINATION',
    title: 'Core vaccines',
    body: 'First line\nSecond line',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const oneArticle = () => Promise.resolve(Response.json({ article }));

  it('calls the public article route the backend registers and unwraps the article', async () => {
    const fetchMock = stubFetch(oneArticle);
    const client = await loadClient({ custom: { apiUrl: `${API_URL}/` } });
    await expect(client.getPublishedArticle('article-1')).resolves.toEqual(article);
    const [method, path] = EDUCATION_ROUTES.GET_PUBLISHED.split(' ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}${path.replace('{contentId}', 'article-1')}`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe(method);
  });

  it('URL-encodes the article ID, so it cannot change the path or query', async () => {
    const fetchMock = stubFetch(oneArticle);
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await client.getPublishedArticle('a/b c?d#e');
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/v1/education/a%2Fb%20c%3Fd%23e`);
  });

  it('passes the AbortSignal to fetch and rethrows an abort unchanged', async () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    const fetchMock = stubFetch(() => Promise.reject(abortError));
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    const { signal } = new AbortController();
    await expect(client.getPublishedArticle('article-1', signal)).rejects.toBe(abortError);
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(signal);
  });

  it.each([404, 500])('reports HTTP status %i, so the page can tell "not found" from a failure', async (status) => {
    stubFetch(() => Promise.resolve(new Response('{}', { status })));
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await expect(client.getPublishedArticle('article-1')).rejects.toMatchObject({ code: 'HTTP', status });
  });

  it('reports a failed connection as NETWORK', async () => {
    stubFetch(() => Promise.reject(new TypeError('offline')));
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await expect(client.getPublishedArticle('article-1')).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('fails with NOT_CONFIGURED, without a request, when there is no URL', async () => {
    const fetchMock = stubFetch(oneArticle);
    const client = await loadClient({});
    await expect(client.getPublishedArticle('article-1')).rejects.toMatchObject({ code: 'NOT_CONFIGURED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['text that is not JSON', () => new Response('<html></html>')],
    ['null', () => Response.json(null)],
    ['an article without the wrapper', () => Response.json(article)],
    ['a null article', () => Response.json({ article: null })],
    ['a missing body', () => Response.json({ article: { ...article, body: undefined } })],
    ['a non-string title', () => Response.json({ article: { ...article, title: 42 } })],
    ['an unknown category', () => Response.json({ article: { ...article, topicCategory: 'OTHER' } })],
  ])('rejects %s as INVALID_RESPONSE', async (_label, respond) => {
    stubFetch(() => Promise.resolve(respond()));
    const client = await loadClient({ custom: { apiUrl: API_URL } });
    await expect(client.getPublishedArticle('article-1')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('categoryForSuggestion', () => {
  it.each([
    ['Vaccines', 'VACCINATION'],
    ['Emergency First Aid', 'EMERGENCY_NUTRITION'],
    ['Nutrition', 'EMERGENCY_NUTRITION'],
  ])('maps %s to %s', async (topic, category) => {
    const client = await loadClient({});
    expect(client.categoryForSuggestion(topic)).toBe(category);
  });

  it('knows every topic the backend suggests', async () => {
    const client = await loadClient({});
    for (const topic of suggestedCategories()) {
      expect(EDUCATION_CATEGORIES).toContain(client.categoryForSuggestion(topic));
    }
  });

  it('is undefined for an unknown topic', async () => {
    const client = await loadClient({});
    expect(client.categoryForSuggestion('Grooming')).toBeUndefined();
  });
});

describe('categories', () => {
  it('match the backend list exactly', async () => {
    const client = await loadClient({});
    expect(client.EDUCATION_CATEGORIES).toEqual(EDUCATION_CATEGORIES);
  });
});
