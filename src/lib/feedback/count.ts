import 'server-only';
import { cache } from 'react';
import { getFeedbackStore } from './store';

/** New feedback waiting for Brett: the badge on Admin → Feedback. cache(): one read per request, shared by the layout and anything else. */
export const newFeedbackCount = cache(async (): Promise<number> => (await getFeedbackStore()).newCount().catch(() => 0));
