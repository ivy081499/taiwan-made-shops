import { COPY } from "@/lib/copy";
import { OriginBadge } from "@/components/ui/OriginBadge";

export type HomeHeroProps = { title: string; lead: string };

// 首頁主視覺：藍染色帶滿版；右邊是一張「產地卡」示意，說明每家店會標什麼
export function HomeHero({ title, lead }: HomeHeroProps) {
  return (
    <section className="-mt-section mx-[calc(50%-50vw)] bg-primary text-primary-contrast">
      <div className="mx-auto grid max-w-content items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1fr_22rem]">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-4 max-w-xl text-lg text-on-primary-muted">{lead}</p>
          <form action="/search" method="get" role="search" className="mt-8 flex max-w-xl gap-2">
            <label htmlFor="hero-q" className="sr-only">
              {COPY.search.keywordLabel}
            </label>
            <input
              id="hero-q"
              type="search"
              name="q"
              maxLength={100}
              placeholder={COPY.search.keywordPlaceholder}
              className="min-h-12 w-full flex-1 rounded-md border border-transparent bg-surface px-4 text-base text-text placeholder:text-text-muted"
            />
            <button
              type="submit"
              className="inline-flex min-h-12 shrink-0 items-center rounded-md border border-text bg-text px-6 font-medium text-primary-contrast hover:bg-primary-hover"
            >
              {COPY.home.searchCta}
            </button>
          </form>
        </div>

        <figure aria-label="產地卡示意" className="hidden rounded-lg bg-surface p-5 text-text shadow-popover lg:block">
          <div className="flex items-center justify-between border-b border-dashed border-border-strong pb-3">
            <p className="font-heading text-lg font-bold">產地卡</p>
            <span aria-hidden="true" className="size-3 rounded-pill border-2 border-border-strong" />
          </div>
          <dl className="mt-3 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-2.5 text-sm">
            <dt className="text-text-muted">產地等級</dt>
            <dd>
              <OriginBadge level="made_in_taiwan" />
            </dd>
            <dt className="text-text-muted">可信度</dt>
            <dd>官方驗證、有證據或店家標示</dd>
            <dt className="text-text-muted">證據</dt>
            <dd>標章字號、官網說明、工廠登記</dd>
            <dt className="text-text-muted">原料</dt>
            <dd>上游店家確認後才顯示</dd>
          </dl>
        </figure>
      </div>
    </section>
  );
}
