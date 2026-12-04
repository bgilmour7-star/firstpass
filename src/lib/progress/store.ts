import 'server-only';
import { usingSupabase } from '../drills/store';
import type { Practice, Team } from '../plans/schema';
import type { Attribute } from './levels';
import type { Answers, CoachScore, Counts, Round } from './report';
import type { Goal } from './pace';

// The seam between progress screens and storage (decision 0030). Supabase in production: RLS shows
// a coach their own scores, and teammates' scores only once they've finished their own round.
// A JSON file in .local/ in local mode, where rounds open on read (there is no timer).

export type RatingsSave = { roundId: string; ratings: Record<string, number>; seconds: number; finish: boolean };
export type ScoreSave = { roundId: string; answers: Answers; done: Attribute[]; noChange: Attribute[]; seconds: number; finish: boolean };
/** Whether each coach on the team scores progress (head coach sets), by user id. */
/** One coach's progress through a round. */
export type RoundStatus = { userId: string; done: number; finished: boolean };
export type ScoringFlags = Record<string, boolean>;

export interface ProgressStore {
  /** The team's rounds, newest first. `null` means the migration hasn't run yet. */
  rounds(teamId: string): Promise<Round[] | null>;
  /** Scores this coach may see: their own, plus teammates' in rounds they've finished (names left blank). */
  scores(teamId: string): Promise<Omit<CoachScore, 'name'>[]>;
  saveScore(teamId: string, userId: string, s: ScoreSave): Promise<void>;
  /** Skill group ratings, 1..5 each (decision 0063). Throws round-closed, not-scoring, bad-ratings, no-round. */
  saveRatings(teamId: string, userId: string, s: RatingsSave): Promise<void>;
  /** Who has started and finished a round, without anyone's answers (for "1 of 3 done"). */
  status(roundId: string): Promise<RoundStatus[]>;
  scoringFlags(teamId: string): Promise<ScoringFlags>;
  /** Head coach only: throws 'not-head-coach'. */
  setScoring(teamId: string, userId: string, on: boolean): Promise<void>;
  /** This coach's own progress emails setting (on by default). */
  emailsOn(teamId: string, userId: string): Promise<boolean>;
  setEmails(teamId: string, userId: string, on: boolean): Promise<void>;
  /** Head coach: send the reminder now to coaches who haven't finished. Throws 'not-head-coach'. */
  remind(roundId: string): Promise<void>;
  /** Active season goals set as a score (decision 0065); older spread goals stay stored and hidden. Empty before the goals migration has run. */
  goals(teamId: string): Promise<Goal[]>;
  /** Head coach: set or change the goal for one skill. Throws not-head-coach, no-report, too-many-goals, bad-target, bad-date. */
  setGoal(teamId: string, userId: string, g: { attribute: Attribute; target: Counts; byDate: string }): Promise<void>;
  /**
   * Head coach: set or change the goal for one area as a target score, 1.0 to 5.0 in 0.5 steps (decision 0065).
   * `baseline` is the area's team score in `baselineRoundId`, a round this coach finished. Throws not-head-coach,
   * no-report, bad-target, bad-date.
   */
  setGoalScore(teamId: string, userId: string, g: { attribute: Attribute; targetScore: number; byDate: string; baselineRoundId: string; baseline: number }): Promise<void>;
  endGoal(teamId: string, goalId: string): Promise<void>;
  /** The first time this coach opens a round's report (analytics, part E). Never throws. */
  recordView(roundId: string): Promise<void>;
  /** A coach took a goal suggestion (analytics, part E). Never throws. */
  recordGoalTaken(practiceId: string, key: string): Promise<void>;
  /** Undo of a goal swap: no longer counted as taken. Never throws. */
  unrecordGoalTaken(practiceId: string, key: string): Promise<void>;
  /** Local mode only: open this month's round like the timer would. Supabase: no-op (the timer does it). */
  openDueRound(team: Team, practices: Practice[], now?: Date): Promise<void>;
}

export async function getProgressStore(): Promise<ProgressStore> {
  if (usingSupabase()) {
    const { SupabaseProgressStore } = await import('./store-supabase');
    return new SupabaseProgressStore();
  }
  const { LocalProgressStore } = await import('./store-local');
  return new LocalProgressStore();
}
