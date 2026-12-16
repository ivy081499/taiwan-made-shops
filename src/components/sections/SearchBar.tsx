import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cx } from "@/components/ui/cx";
import { COPY } from "@/lib/copy";
import type { SearchType } from "@/lib/validation/search";

export type SearchBarProps = {
  formId: string;
  q?: string;
  type: SearchType;
  tabs: { shops: string; products: string };
};

// 搜尋框與「店家｜商品」切換；q 和 type 都屬於同一張搜尋表單（formId）
export function SearchBar({ formId, q, type, tabs }: SearchBarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2" role="search">
        <Input
          form={formId}
          id="search-q"
          type="search"
          name="q"
          label={COPY.search.keywordLabel}
          hideLabel
          defaultValue={q}
          placeholder={COPY.search.keywordPlaceholder}
          maxLength={100}
          className="flex-1"
        />
        <Button form={formId} type="submit">
          {COPY.search.submit}
        </Button>
      </div>
      <nav aria-label="搜尋對象" className="flex gap-2">
        {(["shops", "products"] as const).map((t) => (
          <Link
            key={t}
            href={tabs[t]}
            scroll={false}
            aria-current={t === type ? "page" : undefined}
            className={cx(
              "inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-medium",
              t === type
                ? "border-primary-strong bg-primary-strong text-primary-contrast"
                : "border-border-strong bg-surface text-text hover:bg-surface-muted",
            )}
          >
            {t === "shops" ? COPY.search.tabShops : COPY.search.tabProducts}
          </Link>
        ))}
      </nav>
    </div>
  );
}
