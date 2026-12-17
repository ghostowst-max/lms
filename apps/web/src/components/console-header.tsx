import { ReactNode } from 'react';
import { Icon } from '@/components/ui';

export function ConsoleHeader({
  title,
  intro,
  icon,
  children,
}: {
  title: string;
  intro: string;
  icon: string;
  children?: ReactNode;
}) {
  return (
    <header
      className="relative isolate overflow-hidden rounded-[26px] border border-indigo-900 bg-[#16183d] px-5 py-6 text-white shadow-card sm:px-8 sm:py-8"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 88% -35%, #5345bb 0%, transparent 58%), linear-gradient(120deg, #171936, #252256)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-14 -top-44 -z-10 size-[360px] rounded-full border border-white/15 shadow-[0_0_0_38px_#ffffff0a,0_0_0_76px_#ffffff08]"
      />
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <span className="mb-3 inline-flex size-10 items-center justify-center rounded-xl border border-white/20 bg-white/10">
            <Icon d={icon} />
          </span>
          <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] leading-tight text-white">{title}</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
            {intro}
          </p>
        </div>
        {children}
      </div>
    </header>
  );
}
