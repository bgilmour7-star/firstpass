import { KIND_LABEL, STATUS_LABEL, isFinal, type Kind, type Status } from '@/lib/feedback/schema';

// Small pieces shared by the inbox and the item page. The kind and the status are always a word, never colour alone.
const ICON: Record<Kind, string> = {
  broken: 'M12 8v5M12 16.5h.01M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  confusing: 'M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1 1-1.1 1.8M12 16.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
};

export function KindTag({ kind }: { kind: Kind }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ICON[kind]} />
      </svg>
      {KIND_LABEL[kind]}
    </span>
  );
}

export function StatusTag({ status }: { status: Status }) {
  const dot = status === 'new' ? 'bg-rink-100' : isFinal(status) ? (status === 'declined' ? 'bg-border-200' : 'bg-good-100') : 'bg-whistle-100';
  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
      <i aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'America/Vancouver' });
export const dayTime = (iso: string) => new Date(iso).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' });
