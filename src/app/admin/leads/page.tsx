import { redirect } from 'next/navigation';

// Leads moved: association asks are Admin → Conversions → Associations (decision 0066); the old coach waitlist is gone from the UI (its rows stay in the database).
export default function LeadsPage() {
  redirect('/admin/conversions/associations');
}
