/**
 * Runs the Supabase migrations on an in-process Postgres (PGlite) with stand-ins for
 * Supabase's auth and storage schemas, so SQL can be tested without Docker.
 *
 * These suites run on Node's test runner (`npm run test:sql`), not Jest: PGlite's
 * WebAssembly loader needs real module resolution, which Jest's module system breaks.
 */
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS = join(__dirname, '..', '..', 'supabase', 'migrations');

const SUPABASE_STANDINS = `
  create role anon nologin;
  create role authenticated nologin;
  create schema extensions;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth, public, extensions to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;

  -- Supabase grants new objects to the API roles by default; migrations must undo it.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

export interface TestDb {
  db: PGlite;
  /** Run SQL as a signed-in user (uuid) or as a guest (null), like the API would. */
  as<T = Record<string, unknown>>(user: string | null, sql: string, params?: unknown[]): Promise<T[]>;
  /** Run SQL as the database owner (bypasses RLS). */
  admin<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Sign up an auth user (and so a profile); a random username if none is given. */
  createUser(username?: string): Promise<string>;
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite({ extensions: { citext } });
  await db.exec(SUPABASE_STANDINS);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }

  const as: TestDb['as'] = (user, sql, params = []) =>
    db.transaction(async (tx: Transaction) => {
      await tx.query("select set_config('request.uid', $1, true)", [user ?? '']);
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
      return (await tx.query(sql, params)).rows as never;
    });

  const admin: TestDb['admin'] = async (sql, params = []) => (await db.query(sql, params)).rows as never;

  // Like the app's sign-up: the username is the internal address's local part.
  const createUser = async (username = `user_${crypto.randomUUID().slice(0, 8)}`) => {
    const id = crypto.randomUUID();
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${username}@accounts.test`]);
    return id;
  };

  return { db, as, admin, createUser };
}
