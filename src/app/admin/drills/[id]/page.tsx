import { notFound } from 'next/navigation';
import { getDrillStore } from '@/lib/drills/store';
import { DrillReview } from './review';
import { getRequestStore } from '@/lib/requests/store';

export const dynamic = 'force-dynamic';

export default async function DrillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The coach request that produced this drill, if any (decision 0018), read beside the drill.
  const [detail, requests] = await Promise.all([getDrillStore().then((st) => st.get(id)), getRequestStore().then((r) => r.all()).catch(() => [])]);
  if (!detail) notFound();
  const asked = requests.find((r) => r.kind === 'new' && r.drillId === id) ?? null;
  return <DrillReview detail={detail} asked={asked} />;
}
