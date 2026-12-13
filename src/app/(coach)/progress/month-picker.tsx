'use client';

import { useRouter } from 'next/navigation';
import { Segmented } from '@/components/ui/segmented';

/** Months of one team's reports: the same page in place, so a segmented control (decision 0072). `value` is a month id. */
export function MonthPicker({ options, value }: { options: { id: string; label: string; href: string }[]; value: string }) {
  const router = useRouter();
  return (
    <Segmented
      label="Pick a month"
      size="sm"
      options={options.map((o) => [o.id, o.label] as const)}
      value={value}
      onChange={(id) => {
        const o = options.find((x) => x.id === id);
        if (o) router.push(o.href);
      }}
    />
  );
}
