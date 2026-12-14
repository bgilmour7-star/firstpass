import { redirect } from 'next/navigation';

// Goals moved onto the Progress tabs (decision 0076): they're read on Monthly and Season and edited from the page-level
// "Edit goals" button. Old links and bookmarks land on Season, with the edit sheet open when they asked for it.
export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ edit?: string; skill?: string }> }) {
  const { edit, skill } = await searchParams;
  const q = new URLSearchParams();
  if (edit === '1') q.set('edit', '1');
  if (edit === '1' && skill) q.set('skill', skill);
  redirect(`/progress/season${q.size ? `?${q}` : ''}`);
}
