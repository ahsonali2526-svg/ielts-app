/** "What's inside": big friendly numbers from the content bank, each one a link to where that material lives. */
import { Link } from 'react-router';
import { StarField } from '@/graphics/art';
import { Card, SkillScope } from '@/ui';
import type { InsideNumber } from '../logic/dashboard';

export function InsideBand({ numbers }: { numbers: InsideNumber[] }) {
  if (numbers.length === 0) return null;
  return (
    <SkillScope skill="brand" as="section" aria-label="What's inside">
      <Card tone="gradient" padding="lg" className="isolate overflow-hidden">
        <StarField count={46} seed={11} className="absolute inset-0 -z-10 opacity-60" />
        <div aria-hidden="true" className="absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-on-brand/10 blur-3xl" />
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">What's inside</h2>
        <p className="mt-1 max-w-xl text-[0.9375rem] text-white/90">Everything here is free, works offline and stays on your device.</p>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {numbers.map((item) => (
            <li key={item.key}>
              <Link
                to={item.route}
                className="block h-full rounded-2xl bg-on-brand/12 px-4 py-3.5 ring-1 ring-on-brand/25 transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-on-brand/20 focus-visible:outline-on-brand"
              >
                <span className="tabular block font-display text-[1.75rem] font-extrabold leading-none tracking-tight sm:text-[2rem]">{item.value.toLocaleString('en-GB')}</span>
                <span className="mt-1.5 block text-sm font-semibold text-white/90">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </SkillScope>
  );
}
