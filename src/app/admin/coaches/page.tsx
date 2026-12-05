import { redirect } from 'next/navigation';
import { requireAnalytics } from '@/lib/auth';

// The coaches list became Admin → Conversions (decision 0066). A person's own page, /admin/coaches/<code>, stays.
export default async function CoachesPage() {
  await requireAnalytics('/admin/conversions');
  redirect('/admin/conversions');
}
