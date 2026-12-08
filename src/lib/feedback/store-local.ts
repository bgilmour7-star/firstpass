import 'server-only';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DAILY_LIMIT, nextResolvedAt, type Feedback, type FeedbackInput, type Status } from './schema';
import type { FeedbackStore } from './store';

// Local mode: feedback lives in .local/feedback.json.
const FILE = join(process.cwd(), '.local', 'feedback.json');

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
}
