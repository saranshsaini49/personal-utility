import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  // Each feature owns its tables in `src/features/<feature>/data/<name>.schema.ts`.
  schema: './src/**/*.schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  driver: 'expo',
});
