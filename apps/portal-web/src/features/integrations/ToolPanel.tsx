import type { ReactNode } from "react";

export const inputClass = "border-line bg-surface w-full min-w-0 rounded-lg border px-3 py-2 text-base";
export function ToolPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-line bg-surface min-w-0 rounded-xl border p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
export function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm">
      <span>{title}</span>
      {children}
    </label>
  );
}
