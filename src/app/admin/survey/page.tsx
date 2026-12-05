import { redirect } from 'next/navigation';

// Survey is now Research (decision 0066).
export default function SurveyPage() {
  redirect('/admin/research');
}
