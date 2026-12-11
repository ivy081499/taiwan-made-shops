import { CATEGORIES, COUNTIES, ORIGIN_LEVELS, type ShopFilters } from "@/lib/types";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Select } from "./ui/Select";

// 用一般的 GET 表單，不需要前端 JavaScript 也能搜尋
export function SearchForm({ filters = {} }: { filters?: ShopFilters }) {
  return (
    <form action="/search" method="get" className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
      <Input
        type="search"
        name="q"
        label="關鍵字"
        hideLabel
        defaultValue={filters.q}
        placeholder="輸入店名或商品，例如：毛巾"
      />
      <Select
        name="category"
        label="分類"
        hideLabel
        defaultValue={filters.category ?? ""}
        placeholder="所有分類"
        options={CATEGORIES.map((c) => ({ value: c, label: c }))}
      />
      <Select
        name="county"
        label="縣市"
        hideLabel
        defaultValue={filters.county ?? ""}
        placeholder="所有縣市"
        options={COUNTIES.map((c) => ({ value: c, label: c }))}
      />
      <Select
        name="origin"
        label="產地等級"
        hideLabel
        defaultValue={filters.origin ?? ""}
        placeholder="所有產地等級"
        options={Object.entries(ORIGIN_LEVELS).map(([value, label]) => ({ value, label }))}
      />
      <Button type="submit">搜尋</Button>
    </form>
  );
}
