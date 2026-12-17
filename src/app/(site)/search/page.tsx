import type { Metadata } from "next";
import { ActiveFilters } from "@/components/sections/ActiveFilters";
import { CommunityReviewHits } from "@/components/sections/CommunityReviewHits";
import { ProductGrid } from "@/components/sections/ProductCard";
import { SearchBar } from "@/components/sections/SearchBar";
import { SearchFilters } from "@/components/sections/SearchFilters";
import { PendingRegion, SearchForm, SearchFormProvider, SyncFields } from "@/components/sections/SearchForm";
import { ShopGrid } from "@/components/sections/ShopGrid";
import { SortSelect } from "@/components/sections/SortSelect";
import { absoluteUrl } from "@/components/sections/seo";
import {
  activeChips,
  clearAllHref,
  parseShopParam,
  searchHref,
  stageSort,
  STAGE1_SORTS,
  switchTypeHref,
  type SearchState,
} from "@/components/sections/search-url";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { COPY } from "@/lib/copy";
import { getDisplayCategories, subCategories } from "@/lib/data/categories";
import { searchCommunityReviews, type CommunityHit } from "@/lib/data/community-reviews";
import { searchProducts } from "@/lib/data/products";
import { getPublishedShopsByIds, getShopBySlug, searchShops } from "@/lib/data/shops";
import { DEFAULT_SORT } from "@/lib/site";
import { SORTS, type Product, type Shop } from "@/lib/types";
import { parseSearchParams } from "@/lib/validation/search";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const FORM_ID = "search-form";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseSearchParams(await searchParams);
  const title = p.q ? `「${p.q}」的搜尋結果` : p.type === "products" ? "找商品" : COPY.search.title;
  // 搜尋結果頁不進索引，避免無限多組網址；canonical 指向不帶參數的 /search
  return { title, alternates: { canonical: absoluteUrl("/search") }, robots: { index: false, follow: true } };
}

type Result =
  | { ok: true; kind: "shops"; items: Shop[]; total: number; pageSize: number }
  | { ok: true; kind: "products"; items: Product[]; total: number; pageSize: number }
  | { ok: false };

export default async function SearchPage({ searchParams }: Props) {
  const raw = await searchParams;
  const parsed = parseSearchParams(raw);
  const state: SearchState = {
    ...parsed,
    sort: stageSort(parsed.sort),
    shop: parsed.type === "products" ? parseShopParam(raw.shop) : undefined,
  };

  // 類別和搜尋同時查（資料庫在東京，每多等一次就多一趟來回）
  const categoriesP = getDisplayCategories();
  const shopFilter = state.shop ? await getShopBySlug(state.shop).catch(() => null) : null;

  let result: Result;
  let shopNames = new Map<string, string>();
  // 店家模式、來源不是「政府匯入」時，同一頁也列使用者留下的評論（12/15）
  let community: { hits: CommunityHit[]; total: number } = { hits: [], total: 0 };
  let reviewCounts = new Map<string, number>();
  try {
    if (state.type === "products") {
      // 指定的店家不存在或沒上架 → 查不到任何商品（不退回全部商品）
      const r =
        state.shop && !shopFilter
          ? { products: [], total: 0, pageSize: 24 }
          : await searchProducts({ ...state, shopId: shopFilter?.id });
      const shops = await getPublishedShopsByIds(r.products.map((p) => p.shop_id));
      shopNames = new Map([...shops].map(([id, s]) => [id, s.name]));
      result = { ok: true, kind: "products", items: r.products, total: r.total, pageSize: r.pageSize };
    } else {
      const [r, c] = await Promise.all([
        searchShops(state, { includeReviewCounts: true }),
        // 縣市、可信度、角色是店家才有的條件；有選就不列評論。只在第 1 頁列
        state.source === "gov" || state.page > 1 || state.county || state.minVerify || state.roles?.length
          ? Promise.resolve(community)
          : searchCommunityReviews({ q: state.q, categories: state.categories, origins: state.origins }),
      ]);
      result = { ok: true, kind: "shops", items: r.shops, total: r.total, pageSize: r.pageSize };
      community = c;
      reviewCounts = r.reviewCounts ?? new Map();
    }
  } catch {
    result = { ok: false };
  }

  const categories = await categoriesP;
  const catNames = new Map(categories.map((c) => [c.slug, c.name]));
  const chips = activeChips(state, { categories: catNames, shopName: shopFilter?.name });
  const clearHref = clearAllHref(state);
  const totalPages = result.ok ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const sortOptions = STAGE1_SORTS.map((s) => ({ value: s, label: SORTS[s] }));

  // 區塊順序：搜尋框與切換 → 篩選（清單上方，Ivy 12/16）→ 已選條件 → 結果數與排序 → 卡片 → 分頁
  return (
    <SearchFormProvider>
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{state.type === "products" ? "找商品" : COPY.search.title}</h1>

      <SearchForm id={FORM_ID} action="/search">
        {state.type === "products" && <input type="hidden" name="type" value="products" />}
        {state.shop && <input type="hidden" name="shop" value={state.shop} />}
      </SearchForm>

      <SyncFields value={state.q ?? ""}>
      <SearchBar
        formId={FORM_ID}
        q={state.q}
        type={state.type}
        tabs={{ shops: switchTypeHref(state, "shops"), products: switchTypeHref(state, "products") }}
      />
      </SyncFields>

      <div className="flex flex-col gap-6">
        <SearchFilters
          formId={FORM_ID}
          type={state.type}
          categories={subCategories(categories).map((c) => ({ slug: c.slug, name: c.name }))}
          selected={{
            categories: state.categories ?? [],
            county: state.county,
            origins: state.origins ?? [],
            minVerify: state.minVerify,
            roles: state.roles ?? [],
            source: state.source,
          }}
          activeCount={chips.length}
          clearHref={clearHref}
        />

        <PendingRegion className="flex min-w-0 flex-col gap-4">
          <ActiveFilters chips={chips} clearHref={clearHref} />

          {result.ok ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-text-muted" aria-live="polite">
                  {result.kind === "products" ? COPY.search.totalProducts(result.total) : COPY.search.totalShops(result.total)}
                </p>
                <SyncFields value={state.sort ?? DEFAULT_SORT}>
                  <SortSelect formId={FORM_ID} value={state.sort ?? DEFAULT_SORT} options={sortOptions} />
                </SyncFields>
              </div>

              {result.items.length === 0 && community.total === 0 ? (
                <EmptyState
                  title={result.kind === "products" ? "找不到符合的商品。" : COPY.search.emptyTitle}
                  description={COPY.search.emptyBody}
                  actions={
                    <>
                      <ButtonLink href={clearHref} variant="secondary">
                        清除全部篩選
                      </ButtonLink>
                      {state.q && <ButtonLink href="/shops/new">建議店家</ButtonLink>}
                    </>
                  }
                />
              ) : result.kind === "products" ? (
                <ProductGrid products={result.items} shopNames={shopNames} />
              ) : (
                <>
                  {result.items.length > 0 && <ShopGrid shops={result.items} categoryNames={catNames} reviewCounts={reviewCounts} />}
                  <CommunityReviewHits hits={community.hits} total={community.total} categoryNames={catNames} />
                </>
              )}

              <Pagination
                page={state.page}
                totalPages={totalPages}
                hrefFor={(page) => searchHref({ ...state, page })}
              />
            </>
          ) : (
            <EmptyState
              title={COPY.search.errorTitle}
              actions={<ButtonLink href={searchHref(state)}>{COPY.search.errorBody}</ButtonLink>}
            />
          )}
        </PendingRegion>
      </div>
    </div>
    </SearchFormProvider>
  );
}
