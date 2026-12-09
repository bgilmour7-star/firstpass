import 'server-only';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DAILY_LIMIT, nextResolvedAt, type Feedback, type FeedbackInput, type Status } from './schema';
import type { FeedbackStore } from './store';
import type { MailEntry } from './schema';
import type { Triage } from './triage';

// Local mode: feedback lives in .local/feedback.json.
const FILE = join(process.cwd(), '.local', 'feedback.json');
const SHOT_DIR = join(process.cwd(), '.local', 'feedback-screenshots');
const TRIAGE_FILE = join(process.cwd(), '.local', 'feedback-triage.json');
const MAIL_FILE = join(process.cwd(), '.local', 'feedback-mail.json');

async function read(): Promise<Feedback[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8')) as Feedback[];
  } catch {
    return [];
  }
}
async function write(all: Feedback[]) {
  await fs.mkdir(join(process.cwd(), '.local'), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}

export class LocalFeedbackStore implements FeedbackStore {
  async create(input: FeedbackInput, at: { userId: string; teamId: string | null; appVersion: string }) {
    const all = await read();
    const today = new Date().toISOString().slice(0, 10);
    if (all.filter((f) => f.userId === at.userId && f.createdAt.slice(0, 10) === today).length >= DAILY_LIMIT) throw new Error('feedback-limit');
    const f: Feedback = {
      id: randomUUID(),
      userId: at.userId,
      teamId: at.teamId,
      teamName: null,
      kind: input.kind,
      body: input.body,
      pagePath: input.pagePath,
      device: input.device,
      appVersion: at.appVersion,
      replyOk: input.replyOk,
      status: 'new',
      coachNote: null,
      themes: [],
      githubIssue: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolutionEmailedAt: null,
    };
    await write([f, ...all]);
    return f;
  }
  async mine(userId: string) {
    return (await read()).filter((f) => f.userId === userId);
  }
  async all() {
    return read();
  }
  async get(id: string) {
    return (await read()).find((f) => f.id === id) ?? null;
  }
  async setStatus(id: string, status: Status, note: string | null) {
    const all = await read();
    await write(all.map((f) => (f.id === id ? { ...f, status, coachNote: note, resolvedAt: nextResolvedAt(status, f.resolvedAt, new Date().toISOString()) } : f)));
  }
  async setGithubIssue(id: string, issue: number) {
    const all = await read();
    const f = all.find((x) => x.id === id);
    if (!f || f.githubIssue !== null) return false;
    await write(all.map((x) => (x.id === id ? { ...x, githubIssue: issue, status: x.status === 'new' ? 'triaged' : x.status } : x)));
    return true;
  }
  async newCount() {
    return (await read()).filter((f) => f.status === 'new').length;
  }
  // Local mode has no accounts, so no address to email: Send is off and Copy still works.
  async contact() {
    return null;
  }
  async claimResolutionEmail(id: string) {
    const all = await read();
    const f = all.find((x) => x.id === id);
    if (!f || f.resolutionEmailedAt) return false;
    await write(all.map((x) => (x.id === id ? { ...x, resolutionEmailedAt: new Date().toISOString() } : x)));
    return true;
  }
  async releaseResolutionEmail(id: string) {
    await write((await read()).map((x) => (x.id === id ? { ...x, resolutionEmailedAt: null } : x)));
  }
  async logMail(id: string, kind: MailEntry['kind'], via: MailEntry['via'], subject: string) {
    const all = await readMail();
    all.push({ feedbackId: id, entry: { id: randomUUID(), kind, via, subject: subject.slice(0, 200), createdAt: new Date().toISOString() } });
    await fs.mkdir(join(process.cwd(), '.local'), { recursive: true });
    await fs.writeFile(MAIL_FILE, JSON.stringify(all, null, 2));
  }
  async attachScreenshot(id: string, _userId: string, bytes: Uint8Array) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return false;
    await fs.mkdir(SHOT_DIR, { recursive: true });
    await fs.writeFile(join(SHOT_DIR, `${id}.jpg`), bytes);
    return true;
  }
  async screenshotUrl(id: string) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    try {
      return `data:image/jpeg;base64,${(await fs.readFile(join(SHOT_DIR, `${id}.jpg`))).toString('base64')}`;
    } catch {
      return null;
    }
  }
  async triage(id: string): Promise<Triage | null> {
    try {
      const all = JSON.parse(await fs.readFile(TRIAGE_FILE, 'utf8')) as Record<string, Triage>;
      return all[id] ?? null;
    } catch {
      return null;
    }
  }
  async mail(id: string) {
    return (await readMail()).filter((m) => m.feedbackId === id).map((m) => m.entry);
  }
}

async function readMail(): Promise<{ feedbackId: string; entry: MailEntry }[]> {
  try {
    return JSON.parse(await fs.readFile(MAIL_FILE, 'utf8')) as { feedbackId: string; entry: MailEntry }[];
  } catch {
    return [];
  }
}
