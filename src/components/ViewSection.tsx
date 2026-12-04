import { Icon } from "@iconify/react";
import type { ReactNode } from "react";

/** A titled block in a main-panel view: small uppercase label, then content. */
export function ViewSection({
  title,
  icon,
  aside,
  className = "",
  children,
}: {
  title: string;
  icon?: string;
  /** Muted text after the title, e.g. a count. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={`flex flex-col gap-3 ${className}`}>
      <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
        {icon ? <Icon icon={icon} className="h-3.5 w-3.5" aria-hidden="true" /> : null}
        {title}
        {aside !== undefined ? <span className="font-normal normal-case">· {aside}</span> : null}
      </h2>
      {children}
    </section>
  );
}
