import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      'postgresql://billionbiz:billionbiz_dev@localhost:5432/billionbiz',
  },
  strict: true,
  verbose: true,
});
