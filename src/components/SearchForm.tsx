import { CATEGORIES, COUNTIES, ORIGIN_LEVELS, type ShopFilters } from "@/lib/types";

// 用一般的 GET 表單，不需要前端 JavaScript 也能搜尋
export function SearchForm({ filters = {} }: { filters?: ShopFilters }) {
  const select =
    "rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800";
  return (
    <form action="/search" method="get" className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
      <input
        type="search"
        name="q"
        defaultValue={filters.q}
        placeholder="輸入店名或商品，例如：毛巾"
        className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm"
      />
      <select name="category" defaultValue={filters.category ?? ""} className={select}>
        <option value="">所有分類</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <select name="county" defaultValue={filters.county ?? ""} className={select}>
        <option value="">所有縣市</option>
        {COUNTIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <select name="origin" defaultValue={filters.origin ?? ""} className={select}>
        <option value="">所有產地等級</option>
        {Object.entries(ORIGIN_LEVELS).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <button
        type="submit"
        className="rounded-lg bg-stone-900 px-5 py-2 text-sm font-medium text-white hover:bg-stone-700"
      >
        搜尋
      </button>
    </form>
  );
}
