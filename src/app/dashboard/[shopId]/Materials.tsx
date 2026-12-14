"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { addMaterialSource, deleteMaterialSource, respondMaterialSource } from "@/lib/actions/materials";
import type { MaterialRow } from "@/lib/data/materials";
import { DashForm } from "../DashForms";

const STATUS = { pending: "等對方確認", confirmed: "已確認（公開）", rejected: "被退回" } as const;
const KIND = { material: "原料來自", product: "製造商" } as const;
const supplierLabel = (m: MaterialRow) => m.supplier?.name ?? m.supplier_name ?? "供應商已下架";

// 店家後台「原料與製造來源」（M13）：自己標示的來源，和別人標示來自我這裡、等我確認的
export function MaterialsSection({ shopId, mine, incoming }: { shopId: string; mine: MaterialRow[]; incoming: MaterialRow[] }) {
  const [type, setType] = useState<"site" | "outside">("site");
  return (
    <div className="flex flex-col gap-4">
      {incoming.length > 0 && (
        <div className="flex flex-col gap-2 rounded-md border border-warning bg-warning-surface p-3">
          <h3 className="font-semibold">別的店標示用了你的商品或原料，請確認</h3>
          {incoming.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 border-t border-border pt-2">
              <p>
                {m.buyer?.name}：{m.product_label ? `「${m.product_label}」的` : ""}
                {m.material}（{KIND[m.kind]}是你）
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <DashForm action={respondMaterialSource} hidden={{ id: m.id, decision: "accept" }} submit="確認" />
                <DashForm action={respondMaterialSource} hidden={{ id: m.id, decision: "reject" }} submit="退回" variant="danger">
                  {(err) => <Textarea id={`rej-${m.id}`} name="note" label="退回原因" rows={2} maxLength={300} error={err.note} />}
                </DashForm>
              </div>
            </div>
          ))}
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {mine.map((m) => (
          <li key={m.id} className="flex flex-col gap-1 rounded-md border border-border p-2 text-sm">
            <p>
              {KIND[m.kind]}：{supplierLabel(m)}｜{m.product_label ? `${m.product_label}・` : ""}
              {m.material}｜{STATUS[m.status]}
              {m.status === "rejected" && m.response_note ? `（${m.response_note}）` : ""}
            </p>
            <DashForm action={deleteMaterialSource} hidden={{ id: m.id, shopId }} submit="刪除" variant="danger" confirm="確定刪除這筆來源？" />
          </li>
        ))}
      </ul>

      <details className="rounded-md border border-border p-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">＋ 新增來源</summary>
        <DashForm action={addMaterialSource} hidden={{ shopId }} submit="送出，等對方確認">
          {(err) => (
            <>
              <Select
                name="kind"
                label="類型"
                options={[
                  { value: "material", label: "原料來自" },
                  { value: "product", label: "整件商品由這家製造" },
                ]}
              />
              <Input name="productLabel" label="哪個商品（選填，空白代表全店）" maxLength={80} error={err.productLabel} />
              <Input name="material" label="原料或商品名稱" placeholder="例如：棉紗" maxLength={80} error={err.material} />
              <fieldset className="flex flex-col gap-1">
                <legend className="text-sm font-medium">供應商</legend>
                {(["site", "outside"] as const).map((t) => (
                  <label key={t} className="flex min-h-11 items-center gap-2">
                    <input type="radio" name="supplierType" value={t} checked={type === t} onChange={() => setType(t)} className="size-5" />
                    {t === "site" ? "本站上的製造商（對方在後台確認）" : "不在本站的供應商（管理員確認）"}
                  </label>
                ))}
              </fieldset>
              {type === "site" ? (
                <Input name="supplierRef" label="製造商在本站的店家頁網址" placeholder="https://…/shops/…" error={err.supplierRef} />
              ) : (
                <>
                  <Input name="supplierName" label="供應商名稱" maxLength={100} error={err.supplierName} />
                  <Input name="supplierTaxId" label="統一編號（選填）" inputMode="numeric" maxLength={8} error={err.supplierTaxId} />
                  <Input name="supplierCertNo" label="MIT 微笑標章號碼（選填）" maxLength={40} error={err.supplierCertNo} />
                  <Input name="evidence" label="證明檔（選填，照片或 PDF，4MB 內；只有管理員看得到）" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" error={err.evidence} />
                </>
              )}
            </>
          )}
        </DashForm>
      </details>
    </div>
  );
}
