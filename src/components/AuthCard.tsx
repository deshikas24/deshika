import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="bg-gradient-soft px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-border/60 bg-card/90 p-6 shadow-xl backdrop-blur sm:p-9">
          <div className="mb-6 flex justify-center"><span className="h-1.5 w-14 rounded-full bg-gradient-brand" /></div>
          <h1 className="text-center text-2xl font-extrabold text-brand-deep sm:text-3xl">{title}</h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-input bg-background/70 px-4 py-3 text-base outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:bg-background focus:ring-4 focus:ring-primary/15 sm:text-sm";
export const btnCls =
  "w-full min-h-12 rounded-xl bg-gradient-brand px-6 py-3 text-base font-bold text-primary-foreground shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 disabled:translate-y-0 disabled:opacity-60";
