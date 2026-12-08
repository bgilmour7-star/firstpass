import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defang, buildIssueBody, createIssue, defaultTitle, labelsFor, publicPath } from './github';

vi.mock('server-only', () => ({}));

const f = { kind: 'broken' as const, body: 'Swap shows the same drills.\nIt was fine last week. Call me on 250-555-0100', pagePath: '/plans/6f9619ff-8b86-d011-b42d-00c04fc964ff?tab=2', device: 'iPhone · Safari · installed app', appVersion: '78c483c' };
const all = { summary: 'Swap keeps returning the same three drills after filters are cleared.', includePage: true, includeDevice: true, includeWords: false };

describe('publicPath', () => {
  it('masks unknown later segments, even after odd separators', () => {
    for (const p of ['/team/AbC123xyz9Qw', '/team//AbC123xyz9Qw', '/team%2FAbC123xyz9Qw', '/team/./AbC123xyz9Qw', '/team/x/AbC123xyz9Qw', '/join/x/AbC123xyz9Qw', '/plans/AbCdEfGhIj']) {
      expect(publicPath(p)).not.toMatch(/AbC|AbCd/);
    }
    expect(publicPath('/plans/6f9619ff-8b86-d011-b42d-00c04fc964ff/print')).toBe('/plans/:id/print');
    expect(publicPath('/progress/score')).toBe('/progress/score');
  });
  it('removes ids and query strings', () => {
    expect(publicPath(f.pagePath)).toBe('/plans/:id');
    expect(publicPath('/admin/coaches/c-0104')).toBe('/admin/coaches/c-0104');
    expect(publicPath('/team/1234567/settings')).toBe('/team/:id/settings');
    expect(publicPath('/join/Ab3dE9xZ')).toBe('/join/:token');
    expect(publicPath('/s/tok_abc123/waitlist')).toBe('/s/:token/waitlist');
    expect(publicPath('/p/shareToken#frag`x\n')).toBe('/p/:token');
    expect(publicPath('/unsubscribe/xyz')).toBe('/unsubscribe/:token');
    // Odd input from the browser
    expect(publicPath('/join//CODE12345')).toBe('/join/:token');
    expect(publicPath('/join%2FCODE12345')).toBe('/join/:token');
    expect(publicPath('/join/./CODE12345')).toBe('/join/:token');
    expect(publicPath('/jo\u200bin/CODE12345')).toBe('/join/:token');
    expect(publicPath('/JOIN/CODE12345')).toBe('/JOIN/:token');
    expect(publicPath('/t/ABCDEFGHIJKLMNOP')).toBe('/:x');
    expect(publicPath('/CODE12345')).toBe('/:x');
    expect(publicPath('/plans/')).toBe('/plans');
    expect(publicPath('/%E0%A4%A')).toBe('/:x');
  });
});

describe('the public issue', () => {
  it('has a title with none of her words', () => {
    const t = defaultTitle(f);
    expect(t).toBe('Broken on /plans/:id (iPhone, Safari)');
    expect(t).not.toMatch(/swap|drills/i);
  });
  it('leaves her words out unless asked', () => {
    const body = buildIssueBody(f, all);
    expect(body).not.toContain('250-555-0100');
    expect(body).not.toContain('Their words');
    expect(body).toContain('/plans/:id');
    expect(body).toContain('78c483c');
  });
  it('quotes her words only when asked, line by line', () => {
    const body = buildIssueBody(f, { ...all, includeWords: true });
    expect(body).toContain('> Swap shows the same drills.');
    expect(body).toContain('> It was fine last week.');
  });
  it('drops the page and device when unticked', () => {
    const body = buildIssueBody(f, { ...all, includePage: false, includeDevice: false });
    expect(body).not.toContain('Page:');
    expect(body).not.toContain('iPhone');
  });
  it('stops @mentions and #links in her words', () => {
    expect(defang('ping @bgilmour7 about #12')).toBe('ping @\u200bbgilmour7 about #\u200b12');
    expect(buildIssueBody({ ...f, body: 'hi @someone' }, { ...all, includeWords: true })).not.toContain('@someone');
  });
  it('labels by kind', () => {
    expect(labelsFor('broken')).toEqual(['bug', 'from-coach']);
    expect(labelsFor('idea')).toEqual(['idea', 'from-coach']);
  });
});

describe('createIssue', () => {
  // A machine may have its own GITHUB_TOKEN: set it aside so these tests never use it or reach GitHub.
  const ambient = process.env.GITHUB_TOKEN;
  beforeEach(() => {
    delete process.env.GITHUB_TOKEN;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network used in a test')));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (ambient === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = ambient;
  });
  it('refuses without a token', async () => {
    await expect(createIssue('t', 'b', [])).rejects.toThrow('github-not-configured');
  });
  it('returns the number and sends the token only in the header', async () => {
    process.env.GITHUB_TOKEN = 'ghp_secret';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ number: 212 }) });
    vi.stubGlobal('fetch', fetchMock);
    expect(await createIssue('Title', 'Body', ['bug'])).toBe(212);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/bgilmour7-star/firstpass/issues');
    expect(init.headers.Authorization).toBe('Bearer ghp_secret');
    expect(init.body).not.toContain('ghp_secret');
  });
  it('says timeout, not a generic failure, when GitHub does not answer', async () => {
    process.env.GITHUB_TOKEN = 'ghp_secret';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Object.assign(new Error('t'), { name: 'TimeoutError' })));
    await expect(createIssue('t', 'b', [])).rejects.toThrow('github-timeout');
  });
  it('fails with the status, never the token', async () => {
    process.env.GITHUB_TOKEN = 'ghp_secret';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }));
    await expect(createIssue('t', 'b', [])).rejects.toThrow('github-401');
  });
});
