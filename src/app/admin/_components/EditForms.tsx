"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { editProductAction, editShopAction, saveCategoryAction, type AdminState } from "@/lib/actions/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";
import { COUNTIES } from "@/lib/types";

type Values = Record<string, string | number | boolean | null | undefined>;
const s = (v: Values[string]) => (v === null || v === undefined ? "" : String(v));

function useSubmit(fn: (p: AdminState, fd: FormData) => Promise<AdminState>) {
  const [state, action, pending] = useActionState<AdminState, FormData>(fn, {});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
  return { state, pending, onSubmit, err: state.errors ?? {} };
}

function Status({ state }: { state: AdminState }) {
  if (state.ok) return <p role="status" className="text-success">{COPY_ADMIN.saved}</p>;
  if (state.message) return <p role="alert" className="text-danger">{state.message}</p>;
  return null;
}

// 編輯店家資料（產地等級、可信度、確認狀態、政府欄位不在這裡改）
export function ShopEditForm({ v }: { v: Values }) {
  const { state, pending, onSubmit, err } = useSubmit(editShopAction);
  return (
    <details className="rounded-md border border-border p-2">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">編輯資料</summary>
      <form onSubmit={onSubmit} className="mt-2 flex flex-col gap-3">
        <input type="hidden" name="id" value={s(v.id)} />
        <Status state={state} />
        <Input id="e-name" name="name" label="店名" defaultValue={s(v.name)} maxLength={80} error={err.name} />
        <Textarea id="e-desc" name="description" label="介紹" defaultValue={s(v.description)} rows={3} maxLength={1000} error={err.description} />
        <Select
          id="e-county"
          name="county"
          label="縣市"
          placeholder="（沒有）"
          defaultValue={s(v.county)}
          options={COUNTIES.map((c) => ({ value: c, label: c }))}
          error={err.county}
        />
        <Input id="e-address" name="address" label="地址" defaultValue={s(v.address)} maxLength={200} error={err.address} />
        <Input id="e-maps" name="google_maps_url" label="Google 地圖網址" defaultValue={s(v.google_maps_url)} error={err.google_maps_url} />
        <Input id="e-web" name="website" label="官網（管理員填的會直接公開）" defaultValue={s(v.website)} error={err.website} />
        <Input id="e-company" name="company_name" label="公司名稱" defaultValue={s(v.company_name)} maxLength={100} error={err.company_name} />
        <Textarea id="e-onote" name="origin_note" label="產地說明" defaultValue={s(v.origin_note)} rows={2} maxLength={500} error={err.origin_note} />
        <Input id="e-evi" name="evidence_url" label="證據網址" defaultValue={s(v.evidence_url)} error={err.evidence_url} />
        <Textarea id="e-note" name="note" label={COPY_ADMIN.noteLabel} rows={2} maxLength={500} error={err.note} />
        <div>
          <Button type="submit" size="sm" disabled={pending}>儲存</Button>
        </div>
      </form>
    </details>
  );
}

export function ProductEditForm({ v }: { v: Values }) {
  const { state, pending, onSubmit, err } = useSubmit(editProductAction);
  return (
    <details className="rounded-md border border-border p-2">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">編輯資料</summary>
      <form onSubmit={onSubmit} className="mt-2 flex flex-col gap-3">
        <input type="hidden" name="id" value={s(v.id)} />
        <Status state={state} />
        <Input id="p-name" name="name" label="商品名稱" defaultValue={s(v.name)} maxLength={100} error={err.name} />
        <Input id="p-brand" name="brand" label="品牌" defaultValue={s(v.brand)} maxLength={60} error={err.brand} />
        <Input id="p-model" name="model" label="型號" defaultValue={s(v.model)} maxLength={60} error={err.model} />
        <Textarea id="p-desc" name="description" label="介紹" defaultValue={s(v.description)} rows={3} maxLength={1000} error={err.description} />
        <Input id="p-url" name="product_url" label="購買網址" defaultValue={s(v.product_url)} error={err.product_url} />
        <Input id="p-price" name="price_twd" label="參考價（元）" inputMode="numeric" defaultValue={s(v.price_twd)} error={err.price_twd} />
        <Textarea id="p-onote" name="origin_note" label="產地說明" defaultValue={s(v.origin_note)} rows={2} maxLength={500} error={err.origin_note} />
        <Textarea id="p-note" name="note" label={COPY_ADMIN.noteLabel} rows={2} maxLength={500} error={err.note} />
        <div>
          <Button type="submit" size="sm" disabled={pending}>儲存</Button>
        </div>
      </form>
    </details>
  );
}

// 類別一列：改名、排序、停用（停用前提示有幾家店在用）
export function CategoryForm({ v, isNew }: { v: Values; isNew?: boolean }) {
  const { state, pending, onSubmit, err } = useSubmit(saveCategoryAction);
  const used = Number(v.shopCount ?? 0);
  const key = isNew ? "new" : s(v.slug);
  return (
    <form
      onSubmit={(e) => {
        const off = !isNew && !(e.currentTarget.elements.namedItem("is_active") as HTMLInputElement).checked;
        if (off && v.is_active && used > 0 && !window.confirm(`有 ${used} 家店用這個類別，確定停用？`)) {
          e.preventDefault();
          return;
        }
        onSubmit(e);
      }}
      className="grid items-end gap-2 sm:grid-cols-[8rem_1fr_5rem_auto_auto]"
    >
      <input type="hidden" name="mode" value={isNew ? "new" : "edit"} />
      {isNew ? (
        <Input id={`c-slug-${key}`} name="slug" label="代號" placeholder="例如 clothing" error={err.slug} />
      ) : (
        <>
          <input type="hidden" name="slug" value={s(v.slug)} />
          <p className="min-h-11 text-sm text-text-muted">{s(v.slug)}（{used} 家）</p>
        </>
      )}
      <Input id={`c-name-${key}`} name="name" label="名稱" defaultValue={s(v.name)} maxLength={20} error={err.name} />
      <Input id={`c-sort-${key}`} name="sort" label="排序" inputMode="numeric" defaultValue={s(v.sort ?? 0)} error={err.sort} />
      {!isNew && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={Boolean(v.is_active)} className="size-5" />
          使用中
        </label>
      )}
      <div className="flex min-h-11 items-center gap-2">
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {isNew ? "新增" : "儲存"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}
