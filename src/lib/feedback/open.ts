import type { Kind } from './schema';

// Opens the Send feedback sheet from anywhere in the coach app (decision 0067). The shell listens for the event,
// so a button deep in a screen needs no props through the layout. The starter text is the coach's to edit.
export const FEEDBACK_EVENT = 'firstpass:feedback';
export type FeedbackPreset = { kind?: Kind; body?: string };

export function openFeedback(preset: FeedbackPreset = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<FeedbackPreset>(FEEDBACK_EVENT, { detail: preset }));
}
