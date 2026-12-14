import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { StarRating, StarRatingInput } from "@/components/ui/StarRating";
import { Textarea } from "@/components/ui/Textarea";
import { StarBreakdown } from "@/components/ui/StarBreakdown";
import { DialogDemo, MediaUploaderDemo, TabsDemo, ToastDemo } from "./InteractiveDemos";
// 風格候選只在這頁載入，不影響正式頁面
import "@/styles/themes/candidate-c1.css";
import "@/styles/themes/candidate-c2.css";
import "@/styles/themes/candidate-c3.css";

export const metadata: Metadata = { title: "元件總覽", robots: { index: false } };

// 只在開發環境開放：npm run dev 後打開 /dev/ui
const STATES = [
  { key: "normal", label: "一般", className: "" },
  { key: "hover", label: "hover", className: "force-hover" },
  { key: "focus", label: "focus", className: "force-focus" },
  { key: "disabled", label: "disabled", className: "" },
] as const;

type StateKey = (typeof STATES)[number]["key"];

// 風格候選（M12）：b 是目前正式主題，其餘只在這頁預覽
const THEMES = [
  { id: "b", name: "B 暖色選物（目前正式）", note: "燕麥底、鼠尾草綠、陶土強調" },
  { id: "c1", name: "C1 清爽白瓷", note: "冷調白底、墨綠主色、陶紅強調，圓角小、卡片淡陰影" },
  { id: "c2", name: "C2 台式復古", note: "米黃紙感、朱紅主色、藍綠強調，標題明體、圓角小" },
  { id: "c3", name: "C3 藍染工藝", note: "淡灰藍底、靛藍主色、薑黃強調，圓角中等" },
] as const;

type ThemeId = (typeof THEMES)[number]["id"];

function themeAttr(id: ThemeId) {
  return id === "b" ? undefined : id;
}

function ThemeSample({ id }: { id: ThemeId }) {
  const t = THEMES.find((x) => x.id === id)!;
  return (
    <div data-theme={themeAttr(id)} className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-4">
      <div>
        <h3 className="text-lg font-semibold">{t.name}</h3>
        <p className="text-xs text-text-muted">{t.note}</p>
      </div>
      <Card>
        <p className="font-semibold">範例毛巾工坊</p>
        <p className="mt-1 text-sm text-text-muted">雲林縣虎尾鎮・毛巾</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <OriginBadge level="made_in_taiwan" />
          <Badge tone="success">已確認</Badge>
        </div>
        <StarRating className="mt-2" label="品質" value={4} />
      </Card>
      <div className="flex flex-wrap gap-2">
        <Button size="sm">搜尋</Button>
        <Button size="sm" variant="secondary">
          清除
        </Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StateGrid({ render }: { render: (state: StateKey, idx: number) => ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STATES.map((s, i) => (
        <div key={s.key} className={`flex flex-col gap-2 ${s.className}`}>
          <span className="text-xs text-text-muted">{s.label}</span>
          {render(s.key, i)}
        </div>
      ))}
    </div>
  );
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DevUiPage({ searchParams }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  const raw = (await searchParams).theme;
  const current: ThemeId = THEMES.find((t) => t.id === raw)?.id ?? "b";

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold">元件總覽</h1>
        <p className="mt-2 text-text-muted">
          改 src/styles/themes/default.css 的 tokens，這頁會跟著變。hover、focus 欄位是強制顯示的樣式。
        </p>
      </div>

      <Section title="風格候選（M12）">
        <p className="text-sm text-text-muted">
          先並排看，再點下面的按鈕把整頁換成那套風格。只影響這一頁，正式網站仍是 B。
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {THEMES.map((t) => (
            <ThemeSample key={t.id} id={t.id} />
          ))}
        </div>
        <nav aria-label="整頁套用風格" className="flex flex-wrap gap-2">
          {THEMES.map((t) => (
            <ButtonLink
              key={t.id}
              href={t.id === "b" ? "/dev/ui" : `/dev/ui?theme=${t.id}`}
              size="sm"
              variant={t.id === current ? "primary" : "secondary"}
              aria-current={t.id === current ? "page" : undefined}
            >
              {t.name}
            </ButtonLink>
          ))}
        </nav>
      </Section>

      {/* 下面所有元件套用上面選的風格；比較區放在外面，才不會被一起換掉 */}
      <div data-theme={themeAttr(current)} className="flex flex-col gap-8">
        <Section title="Button">
          {(["primary", "secondary", "ghost", "danger"] as const).map((v) => (
            <StateGrid
              key={v}
              render={(s) => (
                <Button variant={v} disabled={s === "disabled"}>
                  {v}
                </Button>
              )}
            />
          ))}
          <div className="flex flex-wrap gap-3">
            <Button loading>送出</Button>
            <Button size="sm">小按鈕</Button>
            <ButtonLink href="/dev/ui" variant="secondary">
              連結按鈕
            </ButtonLink>
          </div>
        </Section>

        <Section title="Input／Textarea／Select">
          <StateGrid
            render={(s, i) => (
              <Input name={`demo-input-${i}`} label="店名" placeholder="例如：範例毛巾工坊" disabled={s === "disabled"} />
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="demo-error" label="Email" type="email" required error="請填寫正確的 Email" defaultValue="abc" />
            <Input name="demo-hint" label="Google 地圖網址" hint="在 Google 地圖按分享 → 複製連結" />
          </div>
          <StateGrid
            render={(s, i) => (
              <Textarea name={`demo-textarea-${i}`} label="說明" rows={3} disabled={s === "disabled"} />
            )}
          />
          <StateGrid
            render={(s, i) => (
              <Select
                name={`demo-select-${i}`}
                label="縣市"
                placeholder="所有縣市"
                options={[
                  { value: "a", label: "臺北市" },
                  { value: "b", label: "新北市" },
                ]}
                disabled={s === "disabled"}
              />
            )}
          />
        </Section>

        <Section title="Checkbox">
          <StateGrid render={(s) => <Checkbox label="毛巾" disabled={s === "disabled"} />} />
          <Checkbox label="已勾選" defaultChecked />
        </Section>

        <Section title="Badge／OriginBadge">
          <div className="flex flex-wrap gap-2">
            <Badge>neutral</Badge>
            <Badge tone="primary">primary</Badge>
            <Badge tone="success">已認證店家</Badge>
            <Badge tone="warning">草稿</Badge>
            <Badge tone="danger">已隱藏</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <OriginBadge level="made_in_taiwan" />
            <OriginBadge level="processed_in_taiwan" />
            <OriginBadge level="taiwan_brand" />
            <OriginBadge level="not_taiwan" />
          </div>
        </Section>

        <Section title="StarRating">
          <StarRating label="品質" value={4} />
          <StateGrid
            render={(s, i) => (
              <StarRatingInput name={`demo-star-${i}`} label="品質星等" defaultValue={3} disabled={s === "disabled"} />
            )}
          />
        </Section>

        <Section title="StarBreakdown">
          <StarBreakdown className="max-w-sm" counts={{ 5: 12, 4: 6, 3: 2, 2: 1, 1: 3 }} />
          <StarBreakdown className="max-w-sm" counts={{ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }} />
        </Section>

        <Section title="Card">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <p className="font-semibold">卡片標題</p>
              <p className="mt-1 text-sm text-text-muted">卡片內容</p>
            </Card>
          </div>
        </Section>

        <Section title="Tabs">
          <TabsDemo />
        </Section>

        <Section title="Dialog">
          <DialogDemo />
        </Section>

        <Section title="Toast">
          <ToastDemo />
        </Section>

        <Section title="EmptyState">
          <EmptyState
            title="找不到符合的店家。"
            description="試試少選幾個條件。"
            actions={<Button variant="secondary">清除全部篩選</Button>}
          />
        </Section>

        <Section title="Pagination">
          <Pagination page={2} totalPages={5} hrefFor={(p) => `/dev/ui?page=${p}`} />
          <Pagination page={1} totalPages={5} hrefFor={(p) => `/dev/ui?page=${p}`} />
        </Section>

        <Section title="MediaUploader">
          <MediaUploaderDemo />
        </Section>
      </div>
    </div>
  );
}
