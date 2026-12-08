import 'server-only';
import { KIND_LABEL, type Feedback, type Kind } from './schema';

// Turning feedback into a GitHub issue (decision 0067). The repo is PUBLIC, so everything here is built to
// leave the coach out: never her name, team, email or picture, and her exact words only when Brett ticks
// that box. Page paths lose their ids. The token (GITHUB_TOKEN, issues scope) lives in Vercel, never in src.

export const REPO = 'bgilmour7-star/firstpass';
export const githubConfigured = () => Boolean(process.env.GITHUB_TOKEN);

const LABEL: Record<Kind, string> = { broken: 'bug', idea: 'idea', confusing: 'confusing' };
export const labelsFor = (kind: Kind) => [LABEL[kind], 'from-coach'];

/** Segments after these are secrets or tokens (a join code lets anyone join a team): never public. */
const TOKEN_AFTER = new Set(['join', 's', 'p', 'unsubscribe', 'invite', 'auth', 'login', 'reset']);
/** The app's own top-level routes. Anything else is replaced whole, so an unknown first segment can't carry a secret. */
const KNOWN = new Set(['', 'account', 'admin', 'associations', 'drills', 'feedback', 'join', 'login', 'p', 'plans', 'privacy', 'progress', 's', 'signup', 'team', 'today', 'u7', 'unsubscribe', 'auth']);

/** Words the app's own routes use after the first segment. Any other later segment is masked, so a code can't ride along. */
const ROUTE_WORDS = new Set(['new', 'settings', 'password', 'check-in', 'print', 'goals', 'score', 'season', 'joined', 'updates', 'first-practice', 'keep-kids-listening', 'stations-half-ice', 'preview', 'analytics', 'coaches', 'conversions', 'teams', 'design-system', 'drills', 'emails', 'leads', 'phases', 'requests', 'research', 'calls', 'themes', 'send', 'survey', 'waitlist', 'feedback']);

/**
 * /plans/6f9619ff-8b86-... → /plans/:id, /join/ABCD1234 → /join/:token, /whatever → /:x.
 * The path comes from the browser, so it is decoded, stripped of invisible and control characters, and emptied of
 * "", "." and ".." segments before anything is judged. Anything after ? or # is dropped.
 */
export function publicPath(path: string): string {
  let p = path.split(/[?#]/)[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    // keep it as it is; the checks below still apply
  }
  p = p.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff`\s]/g, '');
  const segs = p.split('/').filter((s) => s !== '' && s !== '.' && s !== '..');
  const out = segs.map((s, i) => {
    if (i === 0) return KNOWN.has(s.toLowerCase()) ? s : ':x';
    if (TOKEN_AFTER.has(segs[i - 1].toLowerCase())) return ':token';
    return ROUTE_WORDS.has(s.toLowerCase()) || /^c-\d{4}$/.test(s) ? s : ':id';
  });
  // An unknown first segment hides everything under it.
  const path2 = out[0] === ':x' ? '/:x' : `/${out.join('/')}`;
  return path2.slice(0, 120);
}

/** Her words are public if ticked: stop @name from notifying someone and #12 from linking an unrelated issue. */
export const defang = (s: string) => s.replace(/@(?=\w)/g, '@\u200b').replace(/#(?=\d)/g, '#\u200b');

/** A starting title with none of her words in it. Brett edits it. */
export function defaultTitle(f: Pick<Feedback, 'kind' | 'pagePath' | 'device'>): string {
  const phone = f.device.split(' · ').slice(0, 2).join(', ');
  return `${KIND_LABEL[f.kind]} on ${publicPath(f.pagePath)}${phone ? ` (${phone})` : ''}`.slice(0, 120);
}

export type IssueOptions = { summary: string; includePage: boolean; includeDevice: boolean; includeWords: boolean };

/** The public body. Only what Brett ticked, and nothing that names the coach or her team. */
export function buildIssueBody(f: Pick<Feedback, 'kind' | 'body' | 'pagePath' | 'device' | 'appVersion'>, o: IssueOptions): string {
  const lines = [`**${KIND_LABEL[f.kind]}**, from a coach using Send feedback.`, ''];
  if (o.summary.trim()) lines.push(o.summary.trim(), '');
  const facts: string[] = [];
  if (o.includePage) facts.push(`- Page: \`${publicPath(f.pagePath)}\``);
  if (o.includeDevice) {
    if (f.device) facts.push(`- Device: ${f.device}`);
    if (f.appVersion) facts.push(`- Build: \`${f.appVersion}\``);
  }
  if (facts.length) lines.push(...facts, '');
  if (o.includeWords) lines.push('Their words:', '', ...defang(f.body).split('\n').map((l) => `> ${l}`), '');
  return lines.join('\n').trimEnd();
}

/** Creates the issue and returns its number. Throws 'github-not-configured' without a token; never puts the token in a message. */
export async function createIssue(title: string, body: string, labels: string[]): Promise<number> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('github-not-configured');
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', 'User-Agent': 'firstpass' },
    body: JSON.stringify({ title, body, labels }),
    // A hang after GitHub accepted the ticket would invite a duplicate, so give up and say to look first.
    signal: AbortSignal.timeout(10_000),
  }).catch((e: unknown) => {
    throw new Error(e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'github-timeout' : 'github-network');
  });
  if (!res.ok) throw new Error(`github-${res.status}`);
  const json = (await res.json()) as { number?: unknown };
  if (typeof json.number !== 'number') throw new Error('github-bad-response');
  return json.number;
}
