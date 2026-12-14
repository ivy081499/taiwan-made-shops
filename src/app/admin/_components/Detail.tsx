import Link from "next/link";
import type { ReactNode } from "react";
import { COPY_ADMIN } from "@/lib/copy-admin";

// 列表右邊的詳情（點一列帶 ?id=）；手機改成在列表上方單欄顯示
export function Detail({ title, closeHref, children }: { title: ReactNode; closeHref: string; children: ReactNode }) {
  return (
    <aside aria-label="詳情" className="order-first flex flex-col gap-4 rounded-lg border border-border bg-surface p-card lg:order-last lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={closeHref} className="inline-flex min-h-11 items-center text-sm underline">
          {COPY_ADMIN.close}
        </Link>
      </div>
      {children}
    </aside>
  );
}

export function ListWithDetail({ list, detail }: { list: ReactNode; detail: ReactNode | null }) {
  return (
    <div className={detail ? "grid gap-4 lg:grid-cols-[1fr_24rem]" : ""}>
      <div className="min-w-0">{list}</div>
      {detail}
    </div>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-2 text-sm">
      <dt className="text-text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

// 網址參數：把目前的篩選留著，只改其中幾個
export function hrefWith(base: string, params: Record<string, string | number | undefined>, change: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v !== undefined && v !== "" && v !== 1) sp.set(k, String(v));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", dateStyle: "short", timeStyle: "short" }) : "—";
