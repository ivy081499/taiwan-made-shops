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

export const metadata: Metadata = { title: "元件總覽", robots: { index: false } };

// 只在開發環境開放：npm run dev 後打開 /dev/ui
const STATES = [
  { key: "normal", label: "一般", className: "" },
  { key: "hover", label: "hover", className: "force-hover" },
  { key: "focus", label: "focus", className: "force-focus" },
  { key: "disabled", label: "disabled", className: "" },
] as const;

type StateKey = (typeof STATES)[number]["key"];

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

export default function DevUiPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold">元件總覽</h1>
        <p className="mt-2 text-text-muted">
          改 src/styles/themes/default.css 的 tokens，這頁會跟著變。hover、focus 欄位是強制顯示的樣式。
        </p>
      </div>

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
  );
}
