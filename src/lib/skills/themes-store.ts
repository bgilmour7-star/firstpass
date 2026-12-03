import 'server-only';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type { AgeGroup } from '../drills/schema';
import { supabaseServer } from '../supabase/server';
import { emptyThemes, themes as seed, themesDraftFile, type ThemesDraft } from './themes';

// Where the phases and themes live (decision 0061). A set per age group: a draft the admins edit and a
// published copy the season runs on. Publishing copies the draft over the published row and clears it.
// Until an age group has been published, U7 uses content/skills/themes.json and the others have nothing.
// The same seam as the drill store: Supabase in production, .local/themes.json when developing offline.

export type ThemeSet = {
  age: AgeGroup;
  /** What coaches' seasons run on. Null until an age group has been published (U7 shows the repo's set meanwhile). */
  published: ThemesDraft | null;
  publishedAt: string | null;
  /** Unpublished edits, or null when the draft is the published set. */
  draft: ThemesDraft | null;
  draftAt: string | null;
};

export interface ThemeStore {
  readonly kind: 'supabase' | 'local';
  get(age: AgeGroup): Promise<ThemeSet>;
  saveDraft(age: AgeGroup, doc: ThemesDraft, actor: string): Promise<void>;
  /** Makes the draft the published set. The caller has already checked it has no problems. */
  publish(age: AgeGroup, doc: ThemesDraft, actor: string): Promise<void>;
  discardDraft(age: AgeGroup): Promise<void>;
  /** How many teams of this age group are on each theme (counts only). */
  usage(age: AgeGroup): Promise<Record<string, number>>;
}

/** What an admin is looking at: the draft, else the published set, else the repo's U7 set, else nothing. */
export function working(s: ThemeSet): ThemesDraft {
  return s.draft ?? s.published ?? (s.age === 'U7' ? (seed as ThemesDraft) : emptyThemes());
}
/** What coaches run on now. Null when the age group has no published set and no seed. */
export function live(s: ThemeSet): ThemesDraft | null {
  return s.published ?? (s.age === 'U7' ? (seed as ThemesDraft) : null);
}

function usingSupabase() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function getThemeStore(): Promise<ThemeStore> {
  if (usingSupabase()) return new SupabaseThemeStore();
  if (process.env.NODE_ENV === 'production' && process.env.FIRSTPASS_ALLOW_LOCAL_STORE !== '1') {
    throw new Error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }
  return new LocalThemeStore();
}

const parse = (v: unknown): ThemesDraft | null => {
  const r = themesDraftFile.safeParse(v);
  return r.success ? r.data : null;
};

class SupabaseThemeStore implements ThemeStore {
  readonly kind = 'supabase' as const;
  async get(age: AgeGroup): Promise<ThemeSet> {
    const db = await supabaseServer();
    const [pub, dr] = await Promise.all([
      db.from('theme_published').select('doc, published_at').eq('age_group', age).maybeSingle(),
      db.from('theme_drafts').select('doc, updated_at').eq('age_group', age).maybeSingle(),
    ]);
    if (pub.error) throw pub.error;
    if (dr.error) throw dr.error;
    return {
      age,
      published: pub.data ? parse(pub.data.doc) : null,
      publishedAt: pub.data?.published_at ?? null,
      draft: dr.data ? parse(dr.data.doc) : null,
      draftAt: dr.data?.updated_at ?? null,
    };
  }
  async saveDraft(age: AgeGroup, doc: ThemesDraft, actor: string) {
    const db = await supabaseServer();
    const { error } = await db.from('theme_drafts').upsert({ age_group: age, doc, updated_at: new Date().toISOString(), updated_by: actor });
    if (error) throw error;
  }
  async publish(age: AgeGroup, doc: ThemesDraft, actor: string) {
    const db = await supabaseServer();
    const { error } = await db.from('theme_published').upsert({ age_group: age, doc, published_at: new Date().toISOString(), published_by: actor });
    if (error) throw error;
    const { error: e2 } = await db.from('theme_drafts').delete().eq('age_group', age);
    if (e2) throw e2;
  }
  async discardDraft(age: AgeGroup) {
    const db = await supabaseServer();
    const { error } = await db.from('theme_drafts').delete().eq('age_group', age);
    if (error) throw error;
  }
  async usage(age: AgeGroup) {
    const db = await supabaseServer();
    const { data, error } = await db.rpc('theme_usage', { p_age: age });
    if (error || !data) return {};
    return Object.fromEntries((data as { theme: string; teams: number | string }[]).map((r) => [r.theme, Number(r.teams)]));
  }
}

type Local = Partial<Record<AgeGroup, { published?: { doc: ThemesDraft; at: string }; draft?: { doc: ThemesDraft; at: string } }>>;
const FILE = join(process.cwd(), '.local', 'themes.json');

class LocalThemeStore implements ThemeStore {
  readonly kind = 'local' as const;
  private async read(): Promise<Local> {
    try {
      return JSON.parse(await fs.readFile(FILE, 'utf8')) as Local;
    } catch {
      return {};
    }
  }
  private async write(s: Local) {
    await fs.mkdir(join(process.cwd(), '.local'), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(s, null, 2));
  }
  async get(age: AgeGroup): Promise<ThemeSet> {
    const e = (await this.read())[age];
    return { age, published: e?.published ? parse(e.published.doc) : null, publishedAt: e?.published?.at ?? null, draft: e?.draft ? parse(e.draft.doc) : null, draftAt: e?.draft?.at ?? null };
  }
  async saveDraft(age: AgeGroup, doc: ThemesDraft) {
    const s = await this.read();
    s[age] = { ...s[age], draft: { doc, at: new Date().toISOString() } };
    await this.write(s);
  }
  async publish(age: AgeGroup, doc: ThemesDraft) {
    const s = await this.read();
    s[age] = { published: { doc, at: new Date().toISOString() } };
    await this.write(s);
  }
  async discardDraft(age: AgeGroup) {
    const s = await this.read();
    if (s[age]) delete s[age]!.draft;
    await this.write(s);
  }
  async usage() {
    return {};
  }
}
