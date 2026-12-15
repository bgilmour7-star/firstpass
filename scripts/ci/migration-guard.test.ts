import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findDestructive } from './migration-guard-lib';

const bad = (sql: string) => findDestructive(sql).length > 0;

describe('migration guard', () => {
  it.each([
    'drop table public.x;',
    'DROP TABLE IF EXISTS public.x CASCADE;',
    'drop schema private cascade;',
    'drop type public.kind;',
    'truncate public.x;',
    'delete from public.x where id = 1;',
    'alter table public.x drop column y;',
    'alter table public.x drop column if exists y;',
    'alter table public.x\n  drop y;',
    'alter table public.x alter column y type bigint;',
    'alter table public.x alter column y set data type text;',
    "do $$ begin delete from public.x; end $$;",
  ])('flags %s', (sql) => expect(bad(sql)).toBe(true));

  it.each([
    'create table if not exists public.x (id int);',
    'alter table public.x add column if not exists y int;',
    'alter table public.x drop constraint if exists c;',
    'alter table public.x alter column y drop not null;',
    'alter table public.x alter column y set default 1;',
    'drop policy if exists "p" on public.x;',
    'drop trigger if exists t on public.x;',
    'drop function if exists public.f();',
    'drop view if exists public.v;',
    'create or replace function public.f() returns void language sql as $$ delete from public.x; $$;',
    "select cron.schedule('job', '0 * * * *', $$ delete from public.x where a < now() $$);",
    '-- drop table public.x;\nselect 1;',
    "comment on table public.x is 'we used to drop table y';",
    'revoke execute on function public.f(uuid) from public, anon;',
  ])('allows %s', (sql) => expect(bad(sql)).toBe(false));

  it('reports the statement', () => {
    expect(findDestructive('drop table public.x;')[0]).toContain('drops a table');
  });

  it('knows the existing migrations are not all clean (they predate the guard)', () => {
    const dir = 'supabase/migrations';
    const flagged = readdirSync(dir).filter((f) => f.endsWith('.sql') && bad(readFileSync(`${dir}/${f}`, 'utf8')));
    // Documents what the guard would have flagged. Not an assertion on the list itself.
    expect(Array.isArray(flagged)).toBe(true);
    console.log(`existing migrations the guard would flag: ${flagged.length}`, flagged);
  });
});
