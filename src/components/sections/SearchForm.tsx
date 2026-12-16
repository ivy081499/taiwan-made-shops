"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useRef, useTransition, type FormEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";

// 全站搜尋規則（Ivy 12/16）：送出條件時不整頁重載、不捲回頂端，舊結果留著直到新結果到，
// 清單區淡一點並顯示「更新中」。沒有 JavaScript 時表單照一般 GET 送出。
type Ctx = { pending: boolean; navigate: (href: string) => void; fieldsKey: string; markSubmitted: (qs: string) => void };
const SearchCtx = createContext<Ctx | null>(null);

export function SearchFormProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const qs = useSearchParams().toString();
  const [pending, startTransition] = useTransition();
  // 欄位是 defaultValue（不受控），網址被連結改掉（清除、移除條件）時要重新掛上欄位，
  // 自己送出的變更不用（避免勾選後焦點跑掉）。
  const submitted = useRef<string | null>(null);
  const key = useRef(`${pathname}?${qs}`);
  const current = `${pathname}?${qs}`;
  if (current !== key.current && current !== submitted.current) key.current = current;

  const value: Ctx = {
    pending,
    fieldsKey: key.current,
    markSubmitted: (s) => {
      submitted.current = s;
    },
    navigate: (href) => startTransition(() => router.replace(href, { scroll: false })),
  };
  return <SearchCtx.Provider value={value}>{children}</SearchCtx.Provider>;
}

export function useSearchUi() {
  return useContext(SearchCtx);
}

export function SearchForm({ id, action, children }: { id: string; action: string; children?: ReactNode }) {
  const ctx = useContext(SearchCtx);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!ctx) return;
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) {
      if (typeof v === "string" && v !== "") params.append(k, v);
    }
    const qs = params.toString();
    const href = qs ? `${action}?${qs}` : action;
    ctx.markSubmitted(href);
    ctx.navigate(href);
  };
  return (
    <form id={id} action={action} method="get" className="hidden" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

// 包住結果清單：等新結果時保留舊的、淡一點，螢幕報讀器知道正在更新
export function PendingRegion({ children, className }: { children: ReactNode; className?: string }) {
  const ctx = useContext(SearchCtx);
  const pending = ctx?.pending ?? false;
  return (
    <div aria-busy={pending} className={cx("relative", className)}>
      {pending && (
        <p role="status" className="absolute right-0 -top-7 text-sm text-text-muted">
          更新中…
        </p>
      )}
      <div className={cx("transition-opacity", pending && "opacity-50")}>{children}</div>
    </div>
  );
}
