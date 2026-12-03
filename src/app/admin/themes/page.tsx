import { redirect } from 'next/navigation';

// Admin → Themes is now Admin → Phases.
export default async function ThemesMoved({ searchParams }: { searchParams: Promise<{ age?: string }> }) {
  const { age } = await searchParams;
  redirect(age ? `/admin/phases?age=${encodeURIComponent(age)}` : '/admin/phases');
}
