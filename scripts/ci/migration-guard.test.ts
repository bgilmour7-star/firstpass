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
    '-- create function\ndo $$ begin delete from public.x; end $$;',
    '/* create or replace function */ do $$ begin delete from public.x; end $$;',
    "do $$ begin execute 'drop table public.x'; end $$;",
    "do $$ begin execute format('truncate %I', 'x'); end $$;",
    'do $$ begin alter table public.x drop column y; end $$;',
    'do $$ begin alter table public.x alter column y type int; end $$;',
    'alter table public.x alter column "my col" type int;',
    "select '--'; drop table public.x;",
    "select 'it''s'; drop table public.x;",
    "do $$ begin execute'drop table t'; end $$;",
    "do $$ begin execute('drop table t'); end $$;",
    "select E'\\''; drop table x; select 'a';",
    'merge into t using s on t.id = s.id when matched then delete;',
    'drop foreign table public.f;',
    'drop owned by some_role;',
    'drop database x;',
    'drop materialized view public.v;',
    'drop sequence public.s;',
    'create function f() returns void language sql as $a$ select 1 $a$; delete from public.x;',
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
    "comment on table public.x is 'it''s -- not a comment; drop table y';",
    'create or replace function f() returns void language plpgsql as $f$ begin execute \'select 1\'; end $f$;',
    'do $$ begin if not exists (select 1) then create table public.x (id int); end if; end $$;',
    'revoke execute on function public.f(uuid) from public, anon;',
    'revoke truncate on public.x from anon;',
    'grant truncate on public.x to authenticated;',
    'create table public.x (execute_at timestamptz);',
    'create trigger t after insert on public.x for each row execute function public.f();',
    "select E'it\\'s fine'; select 1;",
  ])('allows %s', (sql) => expect(bad(sql)).toBe(false));

  it('reports the statement', () => {
    expect(findDestructive('drop table public.x;')[0]).toContain('drops a table');
  });

  it('passes every migration already in the repo (they are all additive)', () => {
    const dir = 'supabase/migrations';
    const flagged = readdirSync(dir).filter((f) => f.endsWith('.sql') && bad(readFileSync(`${dir}/${f}`, 'utf8')));
    expect(flagged).toEqual([]);
  });
});
