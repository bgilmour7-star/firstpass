/** A small read-only label about an item's state ("Skipped at check-in"). Dashed, so it never reads as a button or a filled status. */
export function StatusTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center whitespace-nowrap rounded-full border border-dashed border-border-200 px-2.5 py-0.5 text-xs text-ink-200">{children}</span>;
}
