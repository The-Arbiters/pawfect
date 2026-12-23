/**
 * Unit tests for the Education Hub article validation rules.
 *
 * Only `describe`, `it` and `expect` are used, so the file runs unchanged on
 * Vitest 5.x and on the team's planned Vitest ^3.2.7. No AWS, database or
 * network access is needed: the validators are pure functions.
 */
import { describe, expect, it } from 'vitest';
import {
  ARTICLE_STATUSES,
  EDUCATION_CATEGORIES,
  MAX_BODY_LENGTH,
  MAX_EXCERPT_LENGTH,
  MAX_TITLE_LENGTH,
  suggestedCategories,
  validateCreateArticle,
  validateUpdateArticle,
  type FieldError,
  type ValidationResult,
} from '../../lib/educationRules';

// ─── Test helpers ─────────────────────────────────────────────────────────────

/** A fresh, valid create request for every test, so tests never share state. */
function validCreateInput(): Record<string, unknown> {
  return {
    title: 'Core vaccines for puppies',
    body: 'Core vaccines protect against distemper, parvovirus and hepatitis.',
    topicCategory: 'VACCINATION',
  };
}

/** Returns the errors of a failed result, and fails the test if it succeeded. */
function errorsOf<T>(result: ValidationResult<T>): FieldError[] {
  expect(result.ok).toBe(false);
  return result.ok ? [] : result.errors;
}

/** Returns the value of a successful result, and fails the test if it failed. */
function valueOf<T>(result: ValidationResult<T>): T {
  if (!result.ok) {
    throw new Error(`Expected success but got errors: ${JSON.stringify(result.errors)}`);
  }
  return result.value;
}

/** The field names that have at least one error. */
function errorFields(result: ValidationResult<unknown>): string[] {
  return errorsOf(result).map((e) => e.field);
}

// ─── Constants ────────────────────────────────────────────────────────────────

describe('constants', () => {
  it('lists the four provisional categories', () => {
    expect([...EDUCATION_CATEGORIES]).toEqual([
      'VACCINATION',
      'SURGICAL',
      'MATERNITY',
      'EMERGENCY_NUTRITION',
    ]);
  });

  it('lists the two article statuses', () => {
    expect([...ARTICLE_STATUSES]).toEqual(['PUBLISHED', 'ARCHIVED']);
  });

  it('defines the agreed maximum lengths', () => {
    expect(MAX_TITLE_LENGTH).toBe(200);
    expect(MAX_EXCERPT_LENGTH).toBe(500);
    expect(MAX_BODY_LENGTH).toBe(20_000);
  });
});

// ─── validateCreateArticle ────────────────────────────────────────────────────

describe('validateCreateArticle: valid input', () => {
  for (const category of EDUCATION_CATEGORIES) {
    it(`accepts the category ${category}`, () => {
      const value = valueOf(validateCreateArticle({ ...validCreateInput(), topicCategory: category }));
      expect(value.topicCategory).toBe(category);
    });
  }

  it('accepts and trims every optional field', () => {
    const value = valueOf(
      validateCreateArticle({
        ...validCreateInput(),
        title: '  Padded title  ',
        body: '  Padded body  ',
        excerpt: '  Short summary  ',
        authorName: '  Dr. Example  ',
        authorRole: '  Veterinary Surgeon  ',
        imageUrl: '  https://example.com/image.jpg  ',
        readTimeMinutes: 6,
      }),
    );

    expect(value).toEqual({
      title: 'Padded title',
      body: 'Padded body',
      topicCategory: 'VACCINATION',
      excerpt: 'Short summary',
      authorName: 'Dr. Example',
      authorRole: 'Veterinary Surgeon',
      imageUrl: 'https://example.com/image.jpg',
      readTimeMinutes: 6,
    });
  });

  it('leaves out optional fields that are absent', () => {
    const value = valueOf(validateCreateArticle(validCreateInput()));
    expect(Object.keys(value).sort()).toEqual(['body', 'title', 'topicCategory']);
  });

  it('treats a blank optional string as not supplied', () => {
    const value = valueOf(validateCreateArticle({ ...validCreateInput(), excerpt: '   ' }));
    expect('excerpt' in value).toBe(false);
  });
});

describe('validateCreateArticle: missing required fields', () => {
  it('reports title, body and topicCategory together when all are missing', () => {
    expect(errorFields(validateCreateArticle({})).sort()).toEqual(['body', 'title', 'topicCategory']);
  });

  it('requires a title', () => {
    const input = validCreateInput();
    delete input.title;
    expect(errorsOf(validateCreateArticle(input))).toEqual([
      { field: 'title', message: 'Title is required.' },
    ]);
  });

  it('requires a body', () => {
    const input = validCreateInput();
    delete input.body;
    expect(errorsOf(validateCreateArticle(input))).toEqual([
      { field: 'body', message: 'Body is required.' },
    ]);
  });

  it('requires a topicCategory', () => {
    const input = validCreateInput();
    delete input.topicCategory;
    expect(errorsOf(validateCreateArticle(input))).toEqual([
      { field: 'topicCategory', message: 'Topic category is required.' },
    ]);
  });
});

describe('validateCreateArticle: invalid fields', () => {
  it('rejects a title that is blank after trimming', () => {
    expect(errorsOf(validateCreateArticle({ ...validCreateInput(), title: '   ' }))).toEqual([
      { field: 'title', message: 'Title must not be empty.' },
    ]);
  });

  it('rejects a body that is blank after trimming', () => {
    expect(errorsOf(validateCreateArticle({ ...validCreateInput(), body: '' }))).toEqual([
      { field: 'body', message: 'Body must not be empty.' },
    ]);
  });

  it('rejects a title that is not text', () => {
    expect(errorFields(validateCreateArticle({ ...validCreateInput(), title: 42 }))).toEqual(['title']);
  });

  it('rejects a body that is not text', () => {
    expect(errorFields(validateCreateArticle({ ...validCreateInput(), body: ['text'] }))).toEqual(['body']);
  });

  it('rejects an unknown topicCategory', () => {
    expect(errorFields(validateCreateArticle({ ...validCreateInput(), topicCategory: 'WELLNESS' }))).toEqual([
      'topicCategory',
    ]);
  });

  it('matches topicCategory case-sensitively', () => {
    expect(errorFields(validateCreateArticle({ ...validCreateInput(), topicCategory: 'vaccination' }))).toEqual([
      'topicCategory',
    ]);
  });

  it('rejects a topicCategory that is not text', () => {
    expect(errorFields(validateCreateArticle({ ...validCreateInput(), topicCategory: 1 }))).toEqual([
      'topicCategory',
    ]);
  });

  for (const field of ['excerpt', 'authorName', 'authorRole', 'imageUrl']) {
    it(`rejects a non-text ${field}`, () => {
      expect(errorFields(validateCreateArticle({ ...validCreateInput(), [field]: 123 }))).toEqual([field]);
    });

    it(`rejects null for ${field}`, () => {
      expect(errorFields(validateCreateArticle({ ...validCreateInput(), [field]: null }))).toEqual([field]);
    });
  }

  it('reports every invalid field at once', () => {
    const result = validateCreateArticle({
      title: '',
      body: 7,
      topicCategory: 'NOPE',
      excerpt: false,
      readTimeMinutes: -1,
    });
    expect(errorFields(result).sort()).toEqual(['body', 'excerpt', 'readTimeMinutes', 'title', 'topicCategory']);
  });
});

describe('validateCreateArticle: length boundaries', () => {
  it(`accepts a title of exactly ${MAX_TITLE_LENGTH} characters`, () => {
    const title = 'a'.repeat(MAX_TITLE_LENGTH);
    expect(valueOf(validateCreateArticle({ ...validCreateInput(), title })).title).toBe(title);
  });

  it(`rejects a title of ${MAX_TITLE_LENGTH + 1} characters`, () => {
    expect(
      errorsOf(validateCreateArticle({ ...validCreateInput(), title: 'a'.repeat(MAX_TITLE_LENGTH + 1) })),
    ).toEqual([{ field: 'title', message: `Title must be at most ${MAX_TITLE_LENGTH} characters.` }]);
  });

  it('counts the title length after trimming', () => {
    const title = `  ${'a'.repeat(MAX_TITLE_LENGTH)}  `;
    expect(validateCreateArticle({ ...validCreateInput(), title }).ok).toBe(true);
  });

  it(`accepts an excerpt of exactly ${MAX_EXCERPT_LENGTH} characters`, () => {
    const excerpt = 'e'.repeat(MAX_EXCERPT_LENGTH);
    expect(valueOf(validateCreateArticle({ ...validCreateInput(), excerpt })).excerpt).toBe(excerpt);
  });

  it(`rejects an excerpt of ${MAX_EXCERPT_LENGTH + 1} characters`, () => {
    expect(
      errorsOf(validateCreateArticle({ ...validCreateInput(), excerpt: 'e'.repeat(MAX_EXCERPT_LENGTH + 1) })),
    ).toEqual([{ field: 'excerpt', message: `Excerpt must be at most ${MAX_EXCERPT_LENGTH} characters.` }]);
  });

  it(`accepts a body of exactly ${MAX_BODY_LENGTH} characters`, () => {
    const body = 'b'.repeat(MAX_BODY_LENGTH);
    expect(valueOf(validateCreateArticle({ ...validCreateInput(), body })).body).toBe(body);
  });

  it(`rejects a body of ${MAX_BODY_LENGTH + 1} characters`, () => {
    expect(
      errorsOf(validateCreateArticle({ ...validCreateInput(), body: 'b'.repeat(MAX_BODY_LENGTH + 1) })),
    ).toEqual([{ field: 'body', message: `Body must be at most ${MAX_BODY_LENGTH} characters.` }]);
  });
});

describe('validateCreateArticle: readTimeMinutes', () => {
  for (const minutes of [1, 5, 60]) {
    it(`accepts the whole number ${minutes}`, () => {
      expect(valueOf(validateCreateArticle({ ...validCreateInput(), readTimeMinutes: minutes })).readTimeMinutes).toBe(
        minutes,
      );
    });
  }

  const invalid: Array<[string, unknown]> = [
    ['the string "5"', '5'],
    ['the decimal 4.5', 4.5],
    ['zero', 0],
    ['a negative number', -3],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['null', null],
  ];

  for (const [label, minutes] of invalid) {
    it(`rejects ${label}`, () => {
      expect(errorsOf(validateCreateArticle({ ...validCreateInput(), readTimeMinutes: minutes }))).toEqual([
        { field: 'readTimeMinutes', message: 'Read time must be a whole number of minutes greater than 0.' },
      ]);
    });
  }
});

describe('validateCreateArticle: server-controlled fields', () => {
  it('drops contentId, status, managedByAdminId, createdAt and updatedAt', () => {
    const value = valueOf(
      validateCreateArticle({
        ...validCreateInput(),
        contentId: 'client-chosen-id',
        status: 'ARCHIVED',
        managedByAdminId: 'someone-else',
        createdAt: '2000-01-01T00:00:00.000Z',
        updatedAt: '2000-01-01T00:00:00.000Z',
      }),
    );

    for (const field of ['contentId', 'status', 'managedByAdminId', 'createdAt', 'updatedAt']) {
      expect(field in value).toBe(false);
    }
  });

  it('drops unknown fields', () => {
    const value = valueOf(validateCreateArticle({ ...validCreateInput(), isFeatured: true }));
    expect('isFeatured' in value).toBe(false);
  });
});

describe('validateCreateArticle: non-object request bodies', () => {
  const nonObjects: Array<[string, unknown]> = [
    ['undefined', undefined],
    ['null', null],
    ['a string', 'title=Hello'],
    ['a number', 42],
    ['a boolean', true],
    ['an array', [validCreateInput()]],
  ];

  for (const [label, raw] of nonObjects) {
    it(`rejects ${label} without throwing`, () => {
      expect(() => validateCreateArticle(raw)).not.toThrow();
      expect(errorsOf(validateCreateArticle(raw))).toEqual([
        { field: 'request', message: 'Request body must be a JSON object.' },
      ]);
    });
  }
});

// ─── validateUpdateArticle ────────────────────────────────────────────────────

describe('validateUpdateArticle: valid input', () => {
  it('accepts a single editable field', () => {
    expect(valueOf(validateUpdateArticle({ title: '  New title  ' }))).toEqual({ title: 'New title' });
  });

  for (const category of EDUCATION_CATEGORIES) {
    it(`accepts a change to the category ${category}`, () => {
      expect(valueOf(validateUpdateArticle({ topicCategory: category }))).toEqual({ topicCategory: category });
    });
  }

  it('accepts several editable fields together', () => {
    expect(
      valueOf(validateUpdateArticle({ body: 'Updated checklist', excerpt: 'Updated summary', readTimeMinutes: 3 })),
    ).toEqual({ body: 'Updated checklist', excerpt: 'Updated summary', readTimeMinutes: 3 });
  });

  it('drops server-controlled fields sent alongside an editable field', () => {
    expect(
      valueOf(
        validateUpdateArticle({
          title: 'Edited',
          contentId: 'x',
          status: 'PUBLISHED',
          managedByAdminId: 'y',
          createdAt: 'z',
          updatedAt: 'z',
        }),
      ),
    ).toEqual({ title: 'Edited' });
  });
});

describe('validateUpdateArticle: invalid fields', () => {
  it('rejects a blank title when a title is sent', () => {
    expect(errorsOf(validateUpdateArticle({ title: '  ' }))).toEqual([
      { field: 'title', message: 'Title must not be empty.' },
    ]);
  });

  it('rejects a blank body when a body is sent', () => {
    expect(errorsOf(validateUpdateArticle({ body: '' }))).toEqual([
      { field: 'body', message: 'Body must not be empty.' },
    ]);
  });

  it('rejects an unknown topicCategory', () => {
    expect(errorFields(validateUpdateArticle({ topicCategory: 'TRAINING' }))).toEqual(['topicCategory']);
  });

  it('applies the same length limits as create', () => {
    const result = validateUpdateArticle({
      title: 'a'.repeat(MAX_TITLE_LENGTH + 1),
      excerpt: 'e'.repeat(MAX_EXCERPT_LENGTH + 1),
      body: 'b'.repeat(MAX_BODY_LENGTH + 1),
    });
    expect(errorFields(result).sort()).toEqual(['body', 'excerpt', 'title']);
  });

  for (const [label, minutes] of [['"5"', '5'], ['4.5', 4.5], ['0', 0]] as Array<[string, unknown]>) {
    it(`rejects readTimeMinutes ${label}`, () => {
      expect(errorFields(validateUpdateArticle({ readTimeMinutes: minutes }))).toEqual(['readTimeMinutes']);
    });
  }

  it('reports field errors instead of the empty-update error when a field is invalid', () => {
    expect(errorFields(validateUpdateArticle({ authorName: 5 }))).toEqual(['authorName']);
  });
});

describe('validateUpdateArticle: empty updates', () => {
  it('rejects an empty object', () => {
    expect(errorsOf(validateUpdateArticle({}))).toEqual([
      { field: 'request', message: 'Provide at least one editable field to update.' },
    ]);
  });

  it('rejects an update containing only server-controlled fields', () => {
    expect(
      errorsOf(
        validateUpdateArticle({
          contentId: 'x',
          status: 'ARCHIVED',
          managedByAdminId: 'y',
          createdAt: 'z',
          updatedAt: 'z',
        }),
      ),
    ).toEqual([{ field: 'request', message: 'Provide at least one editable field to update.' }]);
  });

  it('rejects an update whose only optional field is blank', () => {
    expect(errorFields(validateUpdateArticle({ excerpt: '   ' }))).toEqual(['request']);
  });
});

describe('validateUpdateArticle: non-object request bodies', () => {
  for (const [label, raw] of [
    ['undefined', undefined],
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
  ] as Array<[string, unknown]>) {
    it(`rejects ${label} without throwing`, () => {
      expect(() => validateUpdateArticle(raw)).not.toThrow();
      expect(errorsOf(validateUpdateArticle(raw))).toEqual([
        { field: 'request', message: 'Request body must be a JSON object.' },
      ]);
    });
  }
});

// ─── suggestedCategories ──────────────────────────────────────────────────────

describe('suggestedCategories', () => {
  it('returns the fallback suggestions from SRS 4.11.4', () => {
    expect(suggestedCategories()).toEqual(['Vaccines', 'Emergency First Aid', 'Nutrition']);
  });

  it('returns a fresh copy each time', () => {
    const first = suggestedCategories();
    const second = suggestedCategories();
    expect(first).not.toBe(second);

    first.push('Changed by caller');
    first[0] = 'Mutated';
    expect(suggestedCategories()).toEqual(['Vaccines', 'Emergency First Aid', 'Nutrition']);
  });
});
