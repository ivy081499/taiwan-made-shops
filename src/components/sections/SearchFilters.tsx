"use client";

import { FilterGroup, FilterPanel, FilterRadio } from "@/components/sections/FilterPanel";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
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

// 搜尋條件：用全站共用的 FilterPanel（桌機在清單上方、基礎條件＋可展開的更多條件；手機滑出滿版畫面）。
// 所有欄位用 form 屬性掛在同一張 GET 表單上，沒有 JavaScript 時按「搜尋」一樣能送出。
export function SearchFilters({ formId, type, categories, selected, activeCount, clearHref }: SearchFiltersProps) {
  const verify = selected.minVerify === "self_declared" ? undefined : selected.minVerify;
  const role = selected.roles.length === 1 ? selected.roles[0] : undefined;
  const shops = type === "shops";

  const source = shops && (
    <FilterGroup legend="資料來源">
      <FilterRadio form={formId} name="source" value="" checked={!selected.source} label="全部" />
      {(Object.keys(DATA_SOURCE_FILTERS) as DataSourceFilter[]).map((s) => (
        <FilterRadio key={s} form={formId} name="source" value={s} checked={selected.source === s} label={DATA_SOURCE_FILTERS[s]} />
      ))}
    </FilterGroup>
  );

  const origin = (
    <FilterGroup legend={COPY.search.originLabel}>
      {(Object.keys(ORIGIN_LEVELS) as OriginLevel[]).map((o) => (
        <Checkbox key={o} form={formId} name="origin" value={o} defaultChecked={selected.origins.includes(o)} label={ORIGIN_LEVELS[o]} />
      ))}
    </FilterGroup>
  );

  const county = shops && (
    <div className="lg:w-48">
      <Select
        form={formId}
        id="filter-county"
        name="county"
        label={COPY.search.countyLabel}
        defaultValue={selected.county ?? ""}
        placeholder={COPY.search.countyAll}
        options={COUNTIES.map((c) => ({ value: c, label: c }))}
      />
    </div>
  );

  const verifyGroup = (
    <FilterGroup legend={COPY.search.verifyLabel}>
      <FilterRadio form={formId} name="verify" value="" checked={!verify} label={COPY.search.verifyAll} />
      <FilterRadio form={formId} name="verify" value="evidence" checked={verify === "evidence"} label={`${ORIGIN_VERIFICATIONS.evidence}以上`} />
      <FilterRadio form={formId} name="verify" value="official" checked={verify === "official"} label={`只看${ORIGIN_VERIFICATIONS.official}`} />
    </FilterGroup>
  );

  const roleGroup = shops && (
    <FilterGroup legend={COPY.search.roleLabel}>
      <FilterRadio form={formId} name="role" value="" checked={!role} label="全部" />
      {(Object.keys(SHOP_ROLES) as ShopRole[]).map((r) => (
        <FilterRadio key={r} form={formId} name="role" value={r} checked={role === r} label={SHOP_ROLES[r]} />
      ))}
    </FilterGroup>
  );

  const categoryGroup = (
    <FilterGroup legend={COPY.search.categoryLabel} wide>
      <div className="grid grid-cols-2 gap-x-2 sm:grid-cols-3 lg:grid-cols-6">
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
    </FilterGroup>
  );

  // 基礎條件：店家看來源、產地、縣市；商品看產地、可信度。其餘放「更多條件」
  const basic = shops ? (
    <>
      {source}
      {origin}
      {county}
    </>
  ) : (
    <>
      {origin}
      {verifyGroup}
    </>
  );
  const more = shops ? (
    <>
      {verifyGroup}
      {roleGroup}
      {categoryGroup}
    </>
  ) : (
    categoryGroup
  );
  const moreActive = selected.categories.length > 0 || (shops && (Boolean(verify) || Boolean(role)));

  return (
    <div className="flex flex-col gap-3">
      <p className="hidden text-sm text-text-muted lg:block">{COPY.search.filterHelp}</p>
      <FilterPanel
        formId={formId}
        activeCount={activeCount}
        clearHref={clearHref}
        basic={basic}
        more={more}
        moreActive={moreActive}
        resetKey={JSON.stringify([type, selected])}
      />
    </div>
  );
}
