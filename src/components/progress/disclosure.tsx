/** A closed-by-default section on a row ("Skill groups (3)"). Native details, so it works with the keyboard and without script. */
export function Disclosure({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm text-rink-100 underline-offset-2 hover:underline [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">›</span>
        {summary}
      </summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}
