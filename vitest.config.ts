import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'amplify/booking/tests/**/*.test.ts',
      'amplify/governance/tests/**/*.test.ts',
      'amplify/engagement/functions/education/tests/**/*.test.ts',
    ],
    environment: 'node',
  },
});
