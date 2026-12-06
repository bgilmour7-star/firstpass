import { BOOKING_URL } from '@/lib/site/booking';

// "Book a call with Brett" (decision 0062): the association page's main ask, beside the email form
// for people who'd rather write. Sits in a teal band, so it matches the form card's size and shape.
// The offer is the thing NMHA asked for: every team starting the season from the same plan.
export function BookCallCard() {
  return (
    <section
      aria-labelledby="book-title"
      className="box-border flex min-w-0 max-w-[520px] flex-[1_1_380px] flex-col gap-5 rounded-2xl bg-surface-100 p-[clamp(24px,3vw,36px)] text-ink-100 shadow-[0_12px_32px_rgba(4,30,40,0.25)]"
    >
      <div className="flex flex-col gap-1.5">
        <h3 id="book-title" className="font-display text-[24px] font-bold leading-tight tracking-[-0.01em]">
          Plan a uniform first month for your teams
        </h3>
        <p className="text-[15px] leading-[22px] text-ink-200">
          Tell Brett how your coaches plan today, and see how every U5–U9 team could start the season from the same plan, fitted to its own ice and kids.
        </p>
      </div>
      <a
        href={BOOKING_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto inline-flex min-h-[52px] items-center justify-center rounded-full bg-rink-100 px-6 text-[17px] font-medium text-surface-100 hover:bg-rink-200"
      >
        Book a call with Brett
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <p className="text-[13px] leading-[19px] text-ink-200">Pick a time that suits you.</p>
    </section>
  );
}
