"use client";

import Link from "next/link";
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useSearchUi } from "@/components/sections/SearchForm";
import { Button, buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";

export type FilterPanelProps = {
  /** 欄位用 form 屬性掛在這張 GET 表單上；沒有 JavaScript 時一樣能送出 */
  formId: string;
  /** 已選條件數，顯示在手機的「篩選」按鈕上 */
  activeCount: number;
  clearHref: string;
  /** 基礎條件：桌機一直顯示 */
  basic: ReactNode;
  /** 更多條件：桌機收在「更多條件」裡，手機全部列出 */
  more?: ReactNode;
  /** 更多條件裡已經有選的，桌機預設展開 */
  moreActive?: boolean;
  /** 有文字欄位時給桌機一個送出按鈕（勾選、下拉一改就自動送出） */
  applyLabel?: string;
  /**
   * 目前生效的條件（伺服器給的值串起來）。值一變就重新掛上欄位：欄位是不受控的 defaultChecked／defaultValue，
   * 使用者點過之後瀏覽器不會照新的預設值改（12/16 取消勾選仍顯示勾選的 bug）。
   */
  resetKey: string;
};

const DESKTOP = "(min-width: 1024px)";

// 全站共用的搜尋條件面板（Ivy 12/16）：
// 桌機放在清單上方，基礎條件預設顯示，「更多條件」可展開收合，一改就更新結果；
// 手機按「篩選」從右邊滑出滿版畫面，底部「清除」「顯示結果」。
export function FilterPanel({ formId, activeCount, clearHref, basic, more, moreActive = false, applyLabel, resetKey }: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(moreActive);
  const sheetId = useId();
  const moreId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ui = useSearchUi();
  const fieldsKey = resetKey;

  // 欄位重新掛上後，把焦點放回剛剛操作的那一格（鍵盤使用者不會迷路）
  useEffect(() => {
    const f = ui?.lastFocus.current;
    if (!f) return;
    ui.lastFocus.current = null;
    const el = Array.from(document.querySelectorAll<HTMLInputElement>(`[form="${formId}"]`)).find(
      (x) => x.name === f.name && (x.type === "text" || x.type === "search" || x.tagName === "SELECT" || x.value === f.value),
    );
    el?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldsKey]);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      toggleRef.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    // 視窗拉寬到桌機版就收起滿版畫面
    const mq = window.matchMedia(DESKTOP);
    const onMq = () => mq.matches && setOpen(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  const onChange = (e: React.FormEvent<HTMLDivElement>) => {
    const t = e.target as HTMLInputElement;
    // 文字欄位按 Enter 或按鈕才送，不要打一個字就送
    if (t.type === "text" || t.type === "search") return;
    if (window.matchMedia(DESKTOP).matches) {
      (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit();
    }
  };

  return (
    <div>
      <Button
        ref={toggleRef}
        variant="secondary"
        className="w-full lg:hidden"
        aria-expanded={open}
        aria-controls={sheetId}
        onClick={() => setOpen(true)}
      >
        {activeCount ? `篩選 (${activeCount})` : "篩選"}
      </Button>

      <div
        id={sheetId}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label="篩選條件"
        onChange={onChange}
        className={cx(
          // 手機：右邊滑出的滿版畫面
          "fixed inset-0 z-50 flex flex-col bg-surface transition-transform duration-200 motion-reduce:transition-none",
          open ? "translate-x-0" : "invisible translate-x-full",
          // 桌機：清單上方的面板
          "lg:visible lg:static lg:z-auto lg:translate-x-0 lg:rounded-lg lg:border lg:border-border lg:transition-none",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-card py-3 lg:hidden">
          <h2 className="text-lg font-bold">篩選條件</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => {
              setOpen(false);
              toggleRef.current?.focus();
            }}
            className="inline-flex size-11 items-center justify-center rounded-md text-2xl hover:bg-surface-muted"
            aria-label="關閉篩選"
          >
            ×
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-card lg:overflow-visible">
          <div className="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-end lg:gap-x-6 lg:gap-y-3">
            <Fragment key={fieldsKey}>{basic}</Fragment>
            <div className="hidden items-center gap-3 lg:ml-auto lg:flex">
              {applyLabel && (
                <Button form={formId} type="submit">
                  {applyLabel}
                </Button>
              )}
              {more && (
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={moreId}
                  onClick={() => setExpanded((v) => !v)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-primary hover:bg-surface-muted"
                >
                  {expanded ? "收合條件" : "更多條件"}
                  <span aria-hidden="true">{expanded ? "▲" : "▼"}</span>
                </button>
              )}
              {activeCount > 0 && (
                <Link href={clearHref} scroll={false} className="inline-flex min-h-11 items-center px-2 text-text-muted underline">
                  清除
                </Link>
              )}
            </div>
          </div>

          {more && (
            <div
              id={moreId}
              className={cx(
                "flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:gap-x-6 lg:gap-y-3 lg:border-t lg:border-border lg:pt-4",
                !expanded && "lg:hidden",
              )}
            >
              <Fragment key={fieldsKey}>{more}</Fragment>
            </div>
          )}
        </div>

        <div className="flex gap-3 border-t border-border bg-surface p-card lg:hidden">
          <Link href={clearHref} scroll={false} className={buttonClass("secondary", "md", "flex-1")}>
            清除
          </Link>
          <Button form={formId} type="submit" className="flex-1" onClick={() => setOpen(false)}>
            顯示結果
          </Button>
        </div>
      </div>
    </div>
  );
}

export function FilterGroup({ legend, children, wide = false }: { legend: string; children: ReactNode; wide?: boolean }) {
  return (
    <fieldset className={cx("flex min-w-0 flex-col", wide && "lg:basis-full")}>
      <legend className="mb-1 text-sm font-medium text-text">{legend}</legend>
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:gap-x-3">{children}</div>
    </fieldset>
  );
}

export function FilterRadio({
  form,
  name,
  value,
  checked,
  label,
}: {
  form: string;
  name: string;
  value: string;
  checked: boolean;
  label: string;
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-base text-text hover:bg-surface-muted">
      <input type="radio" form={form} name={name} value={value} defaultChecked={checked} className="size-5 accent-primary" />
      <span>{label}</span>
    </label>
  );
}

export function FilterText({
  form,
  id,
  name,
  label,
  defaultValue,
  placeholder,
}: {
  form: string;
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col lg:w-72">
      <label htmlFor={id} className="mb-1 text-sm font-medium text-text">
        {label}
      </label>
      <input
        id={id}
        type="search"
        form={form}
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="min-h-11 rounded-md border border-border-strong bg-surface px-3"
      />
    </div>
  );
}
