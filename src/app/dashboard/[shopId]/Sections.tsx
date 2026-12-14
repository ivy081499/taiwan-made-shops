"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { addMyLink, deleteMyLink, deleteMyProduct, saveMyProduct, saveReply, updateMyShop } from "@/lib/actions/dashboard";
import { COUNTIES, LINK_KINDS, ORIGIN_LEVELS, type LinkKind, type OriginLevel } from "@/lib/types";
import { DashForm } from "../DashForms";

type Shop = Record<string, string | null> & { id: string };
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export function ShopInfoForm({ shop }: { shop: Shop }) {
  return (
    <DashForm action={updateMyShop} hidden={{ shopId: shop.id }} submit="儲存店家資料">
      {(err) => (
        <>
          <Input name="name" label="店名" defaultValue={s(shop.name)} maxLength={80} error={err.name} />
          <Textarea name="description" label="店家介紹" defaultValue={s(shop.description)} rows={4} maxLength={1000} error={err.description} />
          <Select name="county" label="縣市" placeholder="（沒有實體店面）" defaultValue={s(shop.county)} options={COUNTIES.map((c) => ({ value: c, label: c }))} error={err.county} />
          <Input name="address" label="地址" defaultValue={s(shop.address)} maxLength={200} error={err.address} />
          <Input name="google_maps_url" label="Google 地圖網址" defaultValue={s(shop.google_maps_url)} error={err.google_maps_url} />
          <Input name="company_name" label="公司名稱" defaultValue={s(shop.company_name)} maxLength={100} error={err.company_name} />
          <Textarea name="origin_note" label="產地說明" defaultValue={s(shop.origin_note)} rows={3} maxLength={500} error={err.origin_note} />
          <Input name="evidence_url" label="證據網址" defaultValue={s(shop.evidence_url)} error={err.evidence_url} />
          <p className="text-sm text-text-muted">產地等級、可信度、確認狀態與統一編號要由管理員修改，請到「檢舉與更正」說明。</p>
        </>
      )}
    </DashForm>
  );
}

export function LinksSection({ shopId, links }: { shopId: string; links: { id: string; kind: LinkKind; url: string; source: string }[] }) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.id} className="flex flex-col gap-1 rounded-md border border-border p-2 text-sm">
            <span>
              {LINK_KINDS[l.kind]}：<span className="break-all">{l.url}</span>
              {l.source === "suggested" && "（路人提供）"}
            </span>
            <DashForm action={deleteMyLink} hidden={{ shopId, linkId: l.id }} submit="刪除" variant="danger" confirm="確定刪除這個連結？" />
          </li>
        ))}
      </ul>
      <DashForm action={addMyLink} hidden={{ shopId }} submit="新增連結" variant="secondary">
        {(err) => (
          <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
            <Select name="kind" label="類型" options={(Object.keys(LINK_KINDS) as LinkKind[]).map((k) => ({ value: k, label: LINK_KINDS[k] }))} error={err.kind} />
            <Input name="url" label="網址" type="url" placeholder="https://" error={err.url} />
          </div>
        )}
      </DashForm>
    </div>
  );
}

type Product = { id: string; name: string; category: string; origin_level: OriginLevel; brand: string | null; model: string | null; description: string | null; product_url: string | null; price_twd: number | null; origin_note: string | null; status: string };

function ProductFields({ p, categories, err }: { p?: Product; categories: { value: string; label: string }[]; err: Record<string, string> }) {
  const id = p?.id ?? "new";
  return (
    <>
      <Input id={`${id}-name`} name="name" label="商品名稱" defaultValue={s(p?.name)} maxLength={100} error={err.name} />
      <Select id={`${id}-cat`} name="category" label="類別" placeholder="請選擇" defaultValue={s(p?.category)} options={categories} error={err.category} />
      <Select
        id={`${id}-origin`}
        name="origin_level"
        label="產地等級"
        placeholder="請選擇"
        defaultValue={s(p?.origin_level)}
        options={(Object.keys(ORIGIN_LEVELS) as OriginLevel[]).map((o) => ({ value: o, label: ORIGIN_LEVELS[o] }))}
        error={err.origin_level}
      />
      <Input id={`${id}-brand`} name="brand" label="品牌（選填）" defaultValue={s(p?.brand)} maxLength={60} error={err.brand} />
      <Input id={`${id}-model`} name="model" label="型號（選填）" defaultValue={s(p?.model)} maxLength={60} error={err.model} />
      <Textarea id={`${id}-desc`} name="description" label="介紹（選填）" defaultValue={s(p?.description)} rows={3} maxLength={1000} error={err.description} />
      <Input id={`${id}-url`} name="product_url" label="購買網址（選填）" defaultValue={s(p?.product_url)} error={err.product_url} />
      <Input id={`${id}-price`} name="price_twd" label="參考價（元，選填）" inputMode="numeric" defaultValue={s(p?.price_twd)} error={err.price_twd} />
      <Textarea id={`${id}-onote`} name="origin_note" label="產地說明（選填）" defaultValue={s(p?.origin_note)} rows={2} maxLength={500} error={err.origin_note} />
    </>
  );
}

export function ProductsSection({ shopId, products, categories }: { shopId: string; products: Product[]; categories: { value: string; label: string }[] }) {
  return (
    <div className="flex flex-col gap-3">
      {products.map((p) => (
        <details key={p.id} className="rounded-md border border-border p-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium">
            {p.name}
            {p.status !== "published" && <span className="text-sm text-warning">（管理員隱藏中）</span>}
          </summary>
          <DashForm action={saveMyProduct} hidden={{ shopId, productId: p.id }} submit="儲存">
            {(err) => <ProductFields p={p} categories={categories} err={err} />}
          </DashForm>
          <div className="mt-2">
            <DashForm action={deleteMyProduct} hidden={{ shopId, productId: p.id }} submit="刪除商品" variant="danger" confirm={`確定刪除「${p.name}」？`} />
          </div>
        </details>
      ))}
      <details className="rounded-md border border-border p-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">＋ 新增商品（新增就上架）</summary>
        <DashForm action={saveMyProduct} hidden={{ shopId, productId: "" }} submit="新增">
          {(err) => <ProductFields categories={categories} err={err} />}
        </DashForm>
      </details>
    </div>
  );
}

export function ReplyForm({ shopId, reviewId, reply }: { shopId: string; reviewId: string; reply: { id: string; body: string } | null }) {
  return (
    <DashForm action={saveReply} hidden={{ shopId, reviewId, replyId: reply?.id ?? "" }} submit={reply ? "修改回覆" : "回覆"} variant="secondary">
      {(err) => <Textarea id={`reply-${reviewId}`} name="body" label="店家回覆" defaultValue={reply?.body ?? ""} rows={2} maxLength={1000} error={err.body} />}
    </DashForm>
  );
}
