"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/browser";

// 頁首右邊：沒登入顯示「登入」，登入後顯示頭像選單（spec/02-pages.md 導覽列）。
// 在瀏覽器讀登入狀態，頁面本身才能維持靜態快取。
type Me = { name: string; role: string } | null;

const itemClass = "inline-flex min-h-11 items-center rounded-md px-3 text-text hover:bg-surface-muted";

export function HeaderAccount() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const pathname = usePathname();

  useEffect(() => {
    const sb = createClient();
    if (!sb) {
      setMe(null);
      return;
    }
    let alive = true;
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return alive && setMe(null);
      const { data: p } = await sb.from("profiles").select("display_name, role").eq("id", data.user.id).maybeSingle();
      if (alive) setMe({ name: (p as { display_name: string } | null)?.display_name ?? "會員", role: (p as { role: string } | null)?.role ?? "user" });
    });
    return () => {
      alive = false;
    };
  }, []);

  if (me === undefined) return <span className="inline-block min-h-11 w-16" aria-hidden="true" />;
  if (me === null) {
    return (
      <Link href="/login" className="inline-flex min-h-11 items-center rounded-md border border-border-strong px-3 text-sm text-text hover:bg-surface-muted">
        登入
      </Link>
    );
  }
  return (
    <details className="relative">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-md px-3 text-sm text-text hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
        {me.name}
      </summary>
      <nav aria-label="帳號選單" className="absolute right-0 z-40 mt-2 flex w-52 flex-col rounded-md border border-border bg-surface p-2 text-sm shadow-popover">
        <Link href="/me" className={itemClass}>我的評論與店家</Link>
        {(me.role === "shop" || me.role === "admin") && <Link href="/dashboard" className={itemClass}>我的店家後台</Link>}
        {me.role === "admin" && <Link href="/admin" className={itemClass}>管理後台</Link>}
        <form action={signOut}>
          <input type="hidden" name="next" value={pathname} />
          <button type="submit" className={`${itemClass} w-full`}>登出</button>
        </form>
      </nav>
    </details>
  );
}
