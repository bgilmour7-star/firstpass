import { redirect } from 'next/navigation';

// Survey is now Research (decision 0066); the download moved with it.
export function GET() {
  redirect('/admin/research/csv');
}
