import { COUNTIES, ORIGIN_LEVELS, type Category, type ShopFilters } from "@/lib/types";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Select } from "./ui/Select";

// 用一般的 GET 表單，不需要前端 JavaScript 也能搜尋（完整篩選在 M4 做）
export function SearchForm({ filters = {}, categories = [] }: { filters?: ShopFilters; categories?: Category[] }) {
  return (
    <form action="/search" method="get" className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
      <Input
        type="search"
        name="q"
        label="關鍵字"
        hideLabel
        defaultValue={filters.q}
        placeholder="找台灣製造的店家或商品"
      />
      <Select
        name="category"
        label="類別"
        hideLabel
        defaultValue={filters.categories?.[0] ?? ""}
        placeholder="所有類別"
        options={categories.filter((c) => c.parent_slug).map((c) => ({ value: c.slug, label: c.name }))}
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
        defaultValue={filters.origins?.[0] ?? ""}
        placeholder="所有產地等級"
        options={Object.entries(ORIGIN_LEVELS).map(([value, label]) => ({ value, label }))}
      />
      <Button type="submit">搜尋</Button>
    </form>
  );
}
