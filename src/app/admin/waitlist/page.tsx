import { redirect } from 'next/navigation';

// The Waitlist tab became Leads, then Conversions → Associations (decisions 0034, 0066). Older lead-alert emails still link here.
export default function WaitlistMoved() {
  redirect('/admin/conversions/associations');
}
