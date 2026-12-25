/**
 * Unit tests for the Education Hub service layer.
 *
 * Uses an in-memory fake repository (defined below, test-only), a controllable
 * clock and counter-based IDs. No AWS, database or network access is needed.
 * Only `describe`, `it` and `expect` are used from Vitest.
 */
import { describe, expect, it } from 'vitest';
import type { EducationArticle, EducationRepository } from '../../lib/educationRepository';
import type { ArticleStatus, EducationCategory } from '../../lib/educationRules';
import {
  createEducationService,
  type EducationService,
  type ServiceResult,
} from '../../lib/educationService';

// ─── Test doubles ─────────────────────────────────────────────────────────────

/**
 * Keeps articles in a Map. It stores and returns COPIES, so a test fails if
 * the service mutates an object it got from the repository instead of saving.
 * It also counts calls, so tests can prove when nothing was read or saved.
 */
class InMemoryEducationRepository implements EducationRepository {
  private readonly items = new Map<string, EducationArticle>();
  putCount = 0;
  getCount = 0;

  async get(contentId: string): Promise<EducationArticle | undefined> {
    this.getCount += 1;
    const found = this.items.get(contentId);
    return found === undefined ? undefined : { ...found };
  }

  async put(article: EducationArticle): Promise<void> {
    this.putCount += 1;
    this.items.set(article.contentId, { ...article });
  }

  async listByStatus(status: ArticleStatus, topicCategory?: EducationCategory): Promise<EducationArticle[]> {
    return [...this.items.values()]
      .filter((a) => a.status === status && (topicCategory === undefined || a.topicCategory === topicCategory))
      .map((a) => ({ ...a }));
  }

  async listAll(): Promise<EducationArticle[]> {
    return [...this.items.values()].map((a) => ({ ...a }));
  }

  /** Test helper: read the stored copy directly, without counting a get. */
  stored(contentId: string): EducationArticle | undefined {
    const found = this.items.get(contentId);
    return found === undefined ? undefined : { ...found };
  }

  /** Test helper: reset the call counters after setting up data. */
  resetCounts(): void {
    this.putCount = 0;
    this.getCount = 0;
  }
}

const T1 = '2026-12-01T09:00:00.000Z';
const T2 = '2026-12-02T09:00:00.000Z';
const T3 = '2026-12-03T09:00:00.000Z';
const T4 = '2026-12-04T09:00:00.000Z';

const ADMIN_A = 'admin-a';
const ADMIN_B = 'admin-b';

/** A fresh service, repository, clock and ID counter for each test. */
function setup(): {
  service: EducationService;
  repository: InMemoryEducationRepository;
  setTime: (iso: string) => void;
} {
  const repository = new InMemoryEducationRepository();
  let currentTime = T1;
  let nextId = 1;

  const service = createEducationService({
    repository,
    generateId: () => `id-${nextId++}`,
    now: () => currentTime,
  });

  return { service, repository, setTime: (iso) => (currentTime = iso) };
}

function articleInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: 'Core vaccines for puppies',
    body: 'Core vaccines protect against distemper, parvovirus and hepatitis.',
    topicCategory: 'VACCINATION',
    excerpt: 'Which vaccines every puppy needs.',
    authorName: 'Dr. Example',
    ...overrides,
  };
}

/** Returns the value of a successful result, and fails the test otherwise. */
function valueOf<T>(result: ServiceResult<T>): T {
  if (!result.ok) {
    throw new Error(`Expected success but got: ${JSON.stringify(result.error)}`);
  }
  return result.value;
}

/** Creates an article at the given time and returns it. */
async function createAt(
  ctx: ReturnType<typeof setup>,
  time: string,
  overrides: Record<string, unknown> = {},
): Promise<EducationArticle> {
  ctx.setTime(time);
  return valueOf(await ctx.service.create(articleInput(overrides), ADMIN_A));
}

const BLANK_ADMIN_IDS: Array<[string, string]> = [
  ['an empty admin ID', ''],
  ['a whitespace admin ID', '   '],
];

// ─── create ───────────────────────────────────────────────────────────────────

describe('create', () => {
  it('saves a valid article as PUBLISHED with server-generated fields', async () => {
    const ctx = setup();
    const article = valueOf(await ctx.service.create(articleInput(), ADMIN_A));

    expect(article).toEqual({
      title: 'Core vaccines for puppies',
      body: 'Core vaccines protect against distemper, parvovirus and hepatitis.',
      topicCategory: 'VACCINATION',
      excerpt: 'Which vaccines every puppy needs.',
      authorName: 'Dr. Example',
      contentId: 'id-1',
      status: 'PUBLISHED',
      managedByAdminId: ADMIN_A,
      createdAt: T1,
      updatedAt: T1,
    });
    expect(ctx.repository.stored('id-1')).toEqual(article);
    expect(ctx.repository.putCount).toBe(1);
  });

  it('ignores server-managed fields sent by the client', async () => {
    const ctx = setup();
    const article = valueOf(
      await ctx.service.create(
        articleInput({
          contentId: 'client-id',
          status: 'ARCHIVED',
          managedByAdminId: 'someone-else',
          createdAt: '2000-01-01T00:00:00.000Z',
          updatedAt: '2000-01-01T00:00:00.000Z',
        }),
        ADMIN_A,
      ),
    );

    expect(article.contentId).toBe('id-1');
    expect(article.status).toBe('PUBLISHED');
    expect(article.managedByAdminId).toBe(ADMIN_A);
    expect(article.createdAt).toBe(T1);
    expect(article.updatedAt).toBe(T1);
  });

  it('returns VALIDATION errors and saves nothing for invalid input', async () => {
    const ctx = setup();
    const result = await ctx.service.create({ title: '', topicCategory: 'WELLNESS' }, ADMIN_A);

    expect(result.ok).toBe(false);
    if (!result.ok && result.error.kind === 'VALIDATION') {
      expect(result.error.errors.map((e) => e.field).sort()).toEqual(['body', 'title', 'topicCategory']);
    } else {
      throw new Error('Expected a VALIDATION error');
    }
    expect(ctx.repository.putCount).toBe(0);
  });

  for (const [label, adminId] of BLANK_ADMIN_IDS) {
    it(`rejects ${label} before touching the repository`, async () => {
      const ctx = setup();
      await expect(ctx.service.create(articleInput(), adminId)).rejects.toThrow('adminId is required');
      expect(ctx.repository.putCount).toBe(0);
      expect(ctx.repository.getCount).toBe(0);
    });
  }
});

// ─── update ───────────────────────────────────────────────────────────────────

describe('update', () => {
  it('changes the supplied fields and keeps the others', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    ctx.setTime(T2);
    const updated = valueOf(await ctx.service.update(original.contentId, { title: 'Updated title' }, ADMIN_A));

    expect(updated).toEqual({ ...original, title: 'Updated title', updatedAt: T2 });
    expect(ctx.repository.stored(original.contentId)).toEqual(updated);
  });

  it('keeps contentId, status and createdAt, and moves updatedAt to the new time', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    ctx.setTime(T3);
    const updated = valueOf(await ctx.service.update(original.contentId, { body: 'New body' }, ADMIN_A));

    expect(updated.contentId).toBe(original.contentId);
    expect(updated.status).toBe('PUBLISHED');
    expect(updated.createdAt).toBe(T1);
    expect(updated.updatedAt).toBe(T3);
  });

  it('records the editing admin as managedByAdminId', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    const updated = valueOf(await ctx.service.update(original.contentId, { excerpt: 'New summary' }, ADMIN_B));
    expect(updated.managedByAdminId).toBe(ADMIN_B);
  });

  it('returns NOT_FOUND for an unknown ID and saves nothing', async () => {
    const ctx = setup();
    const result = await ctx.service.update('missing', { title: 'x' }, ADMIN_A);

    expect(result).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(ctx.repository.putCount).toBe(0);
  });

  it('returns VALIDATION for invalid input without reading or saving', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    ctx.repository.resetCounts();

    const result = await ctx.service.update(original.contentId, { readTimeMinutes: 0 }, ADMIN_A);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.kind).toBe('VALIDATION');
    expect(ctx.repository.getCount).toBe(0);
    expect(ctx.repository.putCount).toBe(0);
    expect(ctx.repository.stored(original.contentId)).toEqual(original);
  });

  it('returns VALIDATION for an empty update', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    ctx.repository.resetCounts();

    const result = await ctx.service.update(original.contentId, {}, ADMIN_A);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.kind).toBe('VALIDATION');
    expect(ctx.repository.putCount).toBe(0);
  });

  it('can edit an archived article, which stays archived', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    const updated = valueOf(await ctx.service.update(original.contentId, { title: 'Edited while archived' }, ADMIN_A));
    expect(updated.status).toBe('ARCHIVED');
    expect(updated.title).toBe('Edited while archived');
  });

  for (const [label, adminId] of BLANK_ADMIN_IDS) {
    it(`rejects ${label} before touching the repository`, async () => {
      const ctx = setup();
      const original = await createAt(ctx, T1);
      ctx.repository.resetCounts();

      await expect(ctx.service.update(original.contentId, { title: 'x' }, adminId)).rejects.toThrow(
        'adminId is required',
      );
      expect(ctx.repository.getCount).toBe(0);
      expect(ctx.repository.putCount).toBe(0);
    });
  }
});

// ─── archive ──────────────────────────────────────────────────────────────────

describe('archive', () => {
  it('marks the article ARCHIVED and keeps it stored', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    const archived = valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    expect(archived.status).toBe('ARCHIVED');
    expect(ctx.repository.stored(original.contentId)?.status).toBe('ARCHIVED');
  });

  it('preserves the content and createdAt, and sets updatedAt and managedByAdminId', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    ctx.setTime(T2);
    const archived = valueOf(await ctx.service.archive(original.contentId, ADMIN_B));

    expect(archived).toEqual({ ...original, status: 'ARCHIVED', updatedAt: T2, managedByAdminId: ADMIN_B });
  });

  it('returns NOT_FOUND for an unknown ID and saves nothing', async () => {
    const ctx = setup();
    expect(await ctx.service.archive('missing', ADMIN_A)).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(ctx.repository.putCount).toBe(0);
  });

  it('does not save again when the article is already archived', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    ctx.setTime(T2);
    const firstArchive = valueOf(await ctx.service.archive(original.contentId, ADMIN_A));
    ctx.repository.resetCounts();

    ctx.setTime(T3);
    const secondArchive = valueOf(await ctx.service.archive(original.contentId, ADMIN_B));

    expect(ctx.repository.putCount).toBe(0);
    expect(secondArchive).toEqual(firstArchive);
  });

  for (const [label, adminId] of BLANK_ADMIN_IDS) {
    it(`rejects ${label} before touching the repository`, async () => {
      const ctx = setup();
      const original = await createAt(ctx, T1);
      ctx.repository.resetCounts();

      await expect(ctx.service.archive(original.contentId, adminId)).rejects.toThrow('adminId is required');
      expect(ctx.repository.getCount).toBe(0);
      expect(ctx.repository.putCount).toBe(0);
    });
  }
});

// ─── republish ────────────────────────────────────────────────────────────────

describe('republish', () => {
  it('republishes an archived article', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    const republished = valueOf(await ctx.service.republish(original.contentId, ADMIN_A));

    expect(republished.status).toBe('PUBLISHED');
    expect(ctx.repository.stored(original.contentId)?.status).toBe('PUBLISHED');
  });

  it('makes the article visible again through public listing and retrieval', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    valueOf(await ctx.service.republish(original.contentId, ADMIN_A));

    const list = valueOf(await ctx.service.listPublished({}));
    expect(list.articles.map((a) => a.contentId)).toEqual([original.contentId]);
    expect(valueOf(await ctx.service.getPublished(original.contentId)).contentId).toBe(original.contentId);
  });

  it('moves updatedAt to the new time and preserves content and createdAt', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    ctx.setTime(T2);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    ctx.setTime(T3);
    const republished = valueOf(await ctx.service.republish(original.contentId, ADMIN_A));

    expect(republished).toEqual({ ...original, status: 'PUBLISHED', updatedAt: T3, managedByAdminId: ADMIN_A });
  });

  it('records the republishing admin as managedByAdminId', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    const republished = valueOf(await ctx.service.republish(original.contentId, ADMIN_B));
    expect(republished.managedByAdminId).toBe(ADMIN_B);
  });

  it('returns NOT_FOUND for an unknown ID and saves nothing', async () => {
    const ctx = setup();
    expect(await ctx.service.republish('missing', ADMIN_A)).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(ctx.repository.putCount).toBe(0);
  });

  it('does not save again when the article is already published', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    ctx.repository.resetCounts();

    ctx.setTime(T2);
    const result = valueOf(await ctx.service.republish(original.contentId, ADMIN_B));

    expect(ctx.repository.putCount).toBe(0);
    expect(result).toEqual(original);
  });

  for (const [label, adminId] of BLANK_ADMIN_IDS) {
    it(`rejects ${label} before touching the repository`, async () => {
      const ctx = setup();
      const original = await createAt(ctx, T1);
      valueOf(await ctx.service.archive(original.contentId, ADMIN_A));
      ctx.repository.resetCounts();

      await expect(ctx.service.republish(original.contentId, adminId)).rejects.toThrow('adminId is required');
      expect(ctx.repository.getCount).toBe(0);
      expect(ctx.repository.putCount).toBe(0);
      expect(ctx.repository.stored(original.contentId)?.status).toBe('ARCHIVED');
    });
  }
});

// ─── listPublished ────────────────────────────────────────────────────────────

describe('listPublished', () => {
  it('hides archived articles', async () => {
    const ctx = setup();
    const visible = await createAt(ctx, T1, { title: 'Visible guide' });
    const hidden = await createAt(ctx, T2, { title: 'Hidden guide' });
    valueOf(await ctx.service.archive(hidden.contentId, ADMIN_A));

    const list = valueOf(await ctx.service.listPublished({}));
    expect(list.articles.map((a) => a.contentId)).toEqual([visible.contentId]);
  });

  it('filters by category', async () => {
    const ctx = setup();
    await createAt(ctx, T1, { topicCategory: 'VACCINATION' });
    const surgical = await createAt(ctx, T2, { topicCategory: 'SURGICAL' });

    const list = valueOf(await ctx.service.listPublished({ category: 'SURGICAL' }));
    expect(list.articles.map((a) => a.contentId)).toEqual([surgical.contentId]);
  });

  it('treats a blank category as no filter', async () => {
    const ctx = setup();
    await createAt(ctx, T1, { topicCategory: 'VACCINATION' });
    await createAt(ctx, T2, { topicCategory: 'SURGICAL' });

    expect(valueOf(await ctx.service.listPublished({ category: '  ' })).articles).toHaveLength(2);
  });

  it('returns VALIDATION for an unknown category', async () => {
    const ctx = setup();
    const result = await ctx.service.listPublished({ category: 'WELLNESS' });

    expect(result.ok).toBe(false);
    if (!result.ok && result.error.kind === 'VALIDATION') {
      expect(result.error.errors.map((e) => e.field)).toEqual(['category']);
    } else {
      throw new Error('Expected a VALIDATION error');
    }
  });

  for (const [field, value] of [
    ['title', 'Tick FEVER prevention'],
    ['excerpt', 'Spotting tick fever early'],
    ['authorName', 'Dr. Tickfever'],
  ] as Array<[string, string]>) {
    it(`finds matches in ${field}, ignoring case`, async () => {
      const ctx = setup();
      const match = await createAt(ctx, T1, {
        title: 'Plain title',
        excerpt: 'Plain excerpt',
        authorName: 'Plain author',
        [field]: value,
      });
      await createAt(ctx, T2, { title: 'Other', excerpt: 'Other', authorName: 'Other' });

      // Upper-case search text against mixed-case stored text proves the match ignores case.
      const list = valueOf(await ctx.service.listPublished({ q: 'TICK' }));
      expect(list.articles.map((a) => a.contentId)).toEqual([match.contentId]);
    });
  }

  it('does not search the body', async () => {
    const ctx = setup();
    await createAt(ctx, T1, { body: 'Only the body mentions parvovirus.', title: 'A', excerpt: 'B', authorName: 'C' });

    const list = valueOf(await ctx.service.listPublished({ q: 'parvovirus' }));
    expect(list.articles).toEqual([]);
  });

  it('trims the search text, and a blank search returns everything', async () => {
    const ctx = setup();
    const target = await createAt(ctx, T1, { title: 'Neonatal kitten care' });
    await createAt(ctx, T2, { title: 'Fasting before surgery' });

    expect(valueOf(await ctx.service.listPublished({ q: '  kitten  ' })).articles.map((a) => a.contentId)).toEqual([
      target.contentId,
    ]);
    expect(valueOf(await ctx.service.listPublished({ q: '   ' })).articles).toHaveLength(2);
  });

  it('combines category filter and search', async () => {
    const ctx = setup();
    // Explicit excerpts: the default excerpt mentions "puppy" and would also match.
    await createAt(ctx, T1, { topicCategory: 'VACCINATION', title: 'Puppy schedule', excerpt: 'Schedule' });
    const target = await createAt(ctx, T2, {
      topicCategory: 'MATERNITY',
      title: 'Puppy birth preparation',
      excerpt: 'Whelping',
    });
    await createAt(ctx, T3, { topicCategory: 'MATERNITY', title: 'Pregnancy nutrition', excerpt: 'Diet' });

    const list = valueOf(await ctx.service.listPublished({ category: 'MATERNITY', q: 'puppy' }));
    expect(list.articles.map((a) => a.contentId)).toEqual([target.contentId]);
  });

  it('sorts newest first, breaking ties by contentId', async () => {
    const ctx = setup();
    const oldest = await createAt(ctx, T1);
    const tieA = await createAt(ctx, T3); // id-2
    const tieB = await createAt(ctx, T3); // id-3
    const middle = await createAt(ctx, T2);

    const list = valueOf(await ctx.service.listPublished({}));
    expect(list.articles.map((a) => a.contentId)).toEqual([
      tieA.contentId,
      tieB.contentId,
      middle.contentId,
      oldest.contentId,
    ]);
  });

  it('does not expose managedByAdminId', async () => {
    const ctx = setup();
    await createAt(ctx, T1);

    const [article] = valueOf(await ctx.service.listPublished({})).articles;
    expect('managedByAdminId' in article).toBe(false);
  });

  it('returns no suggestions when articles match', async () => {
    const ctx = setup();
    await createAt(ctx, T1);

    expect(valueOf(await ctx.service.listPublished({})).suggestedCategories).toEqual([]);
  });

  it('returns an empty list with the fallback suggestions when nothing matches', async () => {
    const ctx = setup();
    await createAt(ctx, T1, { title: 'Vaccines' });

    expect(valueOf(await ctx.service.listPublished({ q: 'no such guide' }))).toEqual({
      articles: [],
      suggestedCategories: ['Vaccines', 'Emergency First Aid', 'Nutrition'],
    });
  });
});

// ─── getPublished ─────────────────────────────────────────────────────────────

describe('getPublished', () => {
  it('returns a published article without managedByAdminId', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);

    const article = valueOf(await ctx.service.getPublished(original.contentId));
    const { managedByAdminId: _hidden, ...expected } = original;
    expect(article).toEqual(expected);
    expect('managedByAdminId' in article).toBe(false);
  });

  it('returns NOT_FOUND for an archived article', async () => {
    const ctx = setup();
    const original = await createAt(ctx, T1);
    valueOf(await ctx.service.archive(original.contentId, ADMIN_A));

    expect(await ctx.service.getPublished(original.contentId)).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
  });

  it('returns NOT_FOUND for an unknown ID', async () => {
    const ctx = setup();
    expect(await ctx.service.getPublished('missing')).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
  });

  it('returns NOT_FOUND for a blank ID without reading the repository', async () => {
    const ctx = setup();
    expect(await ctx.service.getPublished('   ')).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(ctx.repository.getCount).toBe(0);
  });
});

// ─── listAll ──────────────────────────────────────────────────────────────────

describe('listAll', () => {
  it('includes archived articles, newest first, with managedByAdminId', async () => {
    const ctx = setup();
    const older = await createAt(ctx, T1);
    const newer = await createAt(ctx, T2);
    valueOf(await ctx.service.archive(older.contentId, ADMIN_B));

    const all = valueOf(await ctx.service.listAll());

    expect(all.map((a) => [a.contentId, a.status])).toEqual([
      [newer.contentId, 'PUBLISHED'],
      [older.contentId, 'ARCHIVED'],
    ]);
    expect(all.map((a) => a.managedByAdminId)).toEqual([ADMIN_A, ADMIN_B]);
  });
});

// ─── Full round trip ──────────────────────────────────────────────────────────

describe('create → archive → republish round trip', () => {
  it('hides then shows the article without ever deleting it', async () => {
    const ctx = setup();

    // 1. Create: visible to the public.
    const created = await createAt(ctx, T1);
    expect(valueOf(await ctx.service.listPublished({})).articles).toHaveLength(1);

    // 2. Archive: hidden from the public, still stored and listed for admins.
    ctx.setTime(T2);
    valueOf(await ctx.service.archive(created.contentId, ADMIN_A));
    expect(valueOf(await ctx.service.listPublished({})).articles).toHaveLength(0);
    expect(await ctx.service.getPublished(created.contentId)).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(valueOf(await ctx.service.listAll())).toHaveLength(1);
    expect(ctx.repository.stored(created.contentId)).toBeDefined();

    // 3. Republish: visible again with the same content and createdAt.
    ctx.setTime(T4);
    const republished = valueOf(await ctx.service.republish(created.contentId, ADMIN_B));
    expect(republished).toEqual({ ...created, status: 'PUBLISHED', updatedAt: T4, managedByAdminId: ADMIN_B });
    expect(valueOf(await ctx.service.listPublished({})).articles.map((a) => a.contentId)).toEqual([
      created.contentId,
    ]);
    expect(valueOf(await ctx.service.getPublished(created.contentId)).title).toBe(created.title);
    expect(valueOf(await ctx.service.listAll())).toHaveLength(1);
  });
});
