import { COPY } from "@/lib/copy";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";

// 首頁的搜尋框：一般 GET 表單，不需要 JavaScript；按搜尋 → /search?q=
export function SearchForm({ defaultQuery }: { defaultQuery?: string }) {
  return (
    <form action="/search" method="get" role="search" className="flex items-end gap-2">
      <Input
        type="search"
        name="q"
        label={COPY.search.keywordLabel}
        hideLabel
        defaultValue={defaultQuery}
        placeholder={COPY.search.keywordPlaceholder}
        maxLength={100}
        className="flex-1"
      />
      <Button type="submit">{COPY.home.searchCta}</Button>
    </form>
  );
}
