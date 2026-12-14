"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
import { cx } from "@/components/ui/cx";
import { COPY } from "@/lib/copy";
import {
  COUNTIES,
  DATA_SOURCE_FILTERS,
  ORIGIN_LEVELS,
  ORIGIN_VERIFICATIONS,
  SHOP_ROLES,
  type DataSourceFilter,
  type OriginLevel,
  type ShopRole,
} from "@/lib/types";
import type { SearchType } from "@/lib/validation/search";

export type SearchFiltersProps = {
  formId: string;
  type: SearchType;
  categories: { slug: string; name: string }[];
  selected: {
    categories: string[];
    county?: string;
    origins: OriginLevel[];
    minVerify?: "evidence" | "official" | "self_declared";
    roles: ShopRole[];
    source?: DataSourceFilter;
  };
  activeCount: number;
  clearHref: string;
};

const DESKTOP = "(min-width: 1024px)";

// 篩選面板：手機是從底部拉起的抽屜（「清除」「顯示結果」）；桌機是左側固定欄，一勾就更新結果。
// 所有欄位用 form 屬性掛在同一張 GET 表單上，沒有 JavaScript 時按「搜尋」一樣能送出。
export function SearchFilters({ formId, type, categories, selected, activeCount, clearHref }: SearchFiltersProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const onChange = () => {
    if (window.matchMedia(DESKTOP).matches) {
      (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit();
    }
  };

  const verify = selected.minVerify === "self_declared" ? undefined : selected.minVerify;
  const role = selected.roles.length === 1 ? selected.roles[0] : undefined;

  return (
    <div>
      <Button
        ref={toggleRef}
        variant="secondary"
        className="lg:hidden"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        {activeCount ? `篩選 (${activeCount})` : "篩選"}
      </Button>

      {open && (
        <div aria-hidden="true" className="fixed inset-0 z-40 bg-text/40 lg:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        id={panelId}
        aria-label="篩選條件"
        onChange={onChange}
        className={cx(
          "flex-col gap-5",
          open
            ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] overflow-y-auto rounded-t-lg border-t border-border bg-surface p-card"
            : "hidden",
          "lg:static lg:z-auto lg:flex lg:max-h-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0",
        )}
      >
        <p className="text-sm text-text-muted">{COPY.search.filterHelp}</p>

        {type === "shops" && (
          <Group legend="資料來源">
            <Radio form={formId} name="source" value="" checked={!selected.source} label="全部" />
            {(Object.keys(DATA_SOURCE_FILTERS) as DataSourceFilter[]).map((s) => (
              <Radio key={s} form={formId} name="source" value={s} checked={selected.source === s} label={DATA_SOURCE_FILTERS[s]} />
            ))}
          </Group>
        )}

        <Group legend={COPY.search.categoryLabel}>
          <div className="grid grid-cols-2 gap-x-2 lg:grid-cols-1">
            {categories.map((c) => (
              <Checkbox
                key={c.slug}
                form={formId}
                name="category"
                value={c.slug}
                defaultChecked={selected.categories.includes(c.slug)}
                label={c.name}
              />
            ))}
          </div>
        </Group>

        {type === "shops" && (
          <Select
            form={formId}
            id="filter-county"
            name="county"
            label={COPY.search.countyLabel}
            defaultValue={selected.county ?? ""}
            placeholder={COPY.search.countyAll}
            options={COUNTIES.map((c) => ({ value: c, label: c }))}
          />
        )}

        <Group legend={COPY.search.originLabel}>
          {(Object.keys(ORIGIN_LEVELS) as OriginLevel[]).map((o) => (
            <Checkbox
              key={o}
              form={formId}
              name="origin"
              value={o}
              defaultChecked={selected.origins.includes(o)}
              label={ORIGIN_LEVELS[o]}
            />
          ))}
        </Group>

        <Group legend={COPY.search.verifyLabel}>
          <Radio form={formId} name="verify" value="" checked={!verify} label={COPY.search.verifyAll} />
          <Radio form={formId} name="verify" value="evidence" checked={verify === "evidence"} label={`${ORIGIN_VERIFICATIONS.evidence}以上`} />
          <Radio form={formId} name="verify" value="official" checked={verify === "official"} label={`只看${ORIGIN_VERIFICATIONS.official}`} />
        </Group>

        {type === "shops" && (
          <Group legend={COPY.search.roleLabel}>
            <Radio form={formId} name="role" value="" checked={!role} label="全部" />
            {(Object.keys(SHOP_ROLES) as ShopRole[]).map((r) => (
              <Radio key={r} form={formId} name="role" value={r} checked={role === r} label={SHOP_ROLES[r]} />
            ))}
          </Group>
        )}

        <div className="sticky bottom-0 -mx-card -mb-card flex gap-3 border-t border-border bg-surface p-card lg:hidden">
          <Link href={clearHref} className={buttonClass("secondary", "md", "flex-1")}>
            清除
          </Link>
          <Button form={formId} type="submit" className="flex-1">
            顯示結果
          </Button>
        </div>
      </aside>
    </div>
  );
}

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 text-sm font-medium text-text">{legend}</legend>
      {children}
    </fieldset>
  );
}

function Radio({ form, name, value, checked, label }: { form: string; name: string; value: string; checked: boolean; label: string }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-base text-text hover:bg-surface-muted">
      <input type="radio" form={form} name={name} value={value} defaultChecked={checked} className="size-5 accent-primary" />
      <span>{label}</span>
    </label>
  );
}
