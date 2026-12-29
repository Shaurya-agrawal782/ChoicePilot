import type { ReactNode } from "react";

/** Shared Field Guide sage-tinted page introduction band used across workspace routes. */
export default function PageIntroBand({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <section className="no-print bg-tint border-b border-border">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-12">
        <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-primary mb-2.5">
          {eyebrow}
        </p>
        <h1 className="display-heading text-[36px] sm:text-[46px] lg:text-[56px] leading-[1.08] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        <p className="text-[15px] sm:text-[16px] text-muted leading-relaxed mt-3 max-w-2xl">
          {subtitle}
        </p>
        {children}
      </div>
    </section>
  );
}
