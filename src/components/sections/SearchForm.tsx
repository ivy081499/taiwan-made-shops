"use client";

import { useRouter } from "next/navigation";
import { createContext, Fragment, useContext, useRef, useTransition, type FormEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";

// 全站搜尋規則（Ivy 12/16）：送出條件時不整頁重載、不捲回頂端，舊結果留著直到新結果到，
// 清單區淡一點並顯示「更新中」。沒有 JavaScript 時表單照一般 GET 送出。
type Focus = { name: string; value: string } | null;
type Ctx = { pending: boolean; navigate: (href: string) => void; lastFocus: { current: Focus } };
const SearchCtx = createContext<Ctx | null>(null);

export function SearchFormProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // 欄位跟著伺服器給的條件重新掛上（FilterPanel 的 resetKey、SyncFields）；重新掛上會失去焦點，
  // 送出前記下焦點所在欄位，掛好後由 FilterPanel 放回去。
  const lastFocus = useRef<Focus>(null);
  const value: Ctx = {
    pending,
    lastFocus,
    navigate: (href) => startTransition(() => router.push(href, { scroll: false })),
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
    const a = document.activeElement as HTMLInputElement | null;
    ctx.lastFocus.current = a?.name && a.getAttribute("form") === e.currentTarget.id ? { name: a.name, value: a.value } : null;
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

// 掛在搜尋表單上、但不在 FilterPanel 裡的欄位（關鍵字、排序）：值一變就重新掛上
export function SyncFields({ value, children }: { value: string; children: ReactNode }) {
  return <Fragment key={value}>{children}</Fragment>;
}
