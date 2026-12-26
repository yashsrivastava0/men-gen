/** Only for looking at the schema with drizzle-kit. Migrations are written by the harness, so drizzle-kit never has to ask. */
import { defineConfig } from 'drizzle-kit';

export default defineConfig({ dialect: 'postgresql', driver: 'pglite', schema: './backend/generated/schema.ts', out: './.out/drizzle' });
