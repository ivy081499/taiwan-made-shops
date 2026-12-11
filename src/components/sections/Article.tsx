import type { ReactNode } from "react";

export type ArticleProps = {
  title: string;
  /** 例如「版本 0.1（草稿）．更新日 2026-12-11」 */
  meta?: string;
  notice?: string;
  children: ReactNode;
};

// 單欄文章版，最寬 720px（/about、/terms、/privacy）
export function Article({ title, meta, notice, children }: ArticleProps) {
  return (
    <article className="mx-auto flex w-full max-w-prose flex-col gap-6">
      {notice && (
        <p role="note" className="rounded-md border border-warning bg-warning-surface px-4 py-3 font-medium text-warning">
          {notice}
        </p>
      )}
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {meta && <p className="mt-2 text-sm text-text-muted">{meta}</p>}
      </header>
      <div className="flex flex-col gap-6 text-text [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_section]:flex [&_section]:scroll-mt-24 [&_section]:flex-col [&_section]:gap-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </article>
  );
}
