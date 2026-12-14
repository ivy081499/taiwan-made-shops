import Link from "next/link";
import type { MaterialRow } from "@/lib/data/materials";

export type ShopMaterialsProps = { uses: MaterialRow[]; supplies: MaterialRow[] };

function Supplier({ m }: { m: MaterialRow }) {
  const name = m.supplier?.name ?? m.supplier_name ?? "供應商已下架";
  return (
    <>
      {m.supplier ? (
        <Link href={`/shops/${m.supplier.slug}`} className="text-primary-strong underline underline-offset-4">{name}</Link>
      ) : (
        name
      )}
      {m.supplier_mit_valid && <span className="ml-1 text-sm text-text-muted">（MIT 標章）</span>}
    </>
  );
}

// 店家頁「原料來自／製造商」與「供應給」（M13）：只列對方確認過的
export function ShopMaterials({ uses, supplies }: ShopMaterialsProps) {
  if (uses.length === 0 && supplies.length === 0) return null;
  const made = uses.filter((m) => m.kind === "product");
  const materials = uses.filter((m) => m.kind === "material");
  const item = (label: string | null, what: string) => `${label ? `${label}・` : ""}${what}`;
  return (
    <section aria-labelledby="materials-title" className="flex flex-col gap-3">
      <h2 id="materials-title" className="text-xl font-semibold">原料與製造來源</h2>
      {made.length > 0 && (
        <div>
          <h3 className="font-medium">製造商</h3>
          <ul className="list-disc pl-5">
            {made.map((m) => (
              <li key={m.id}>{item(m.product_label, m.material)}：<Supplier m={m} /></li>
            ))}
          </ul>
        </div>
      )}
      {materials.length > 0 && (
        <div>
          <h3 className="font-medium">原料來自</h3>
          <ul className="list-disc pl-5">
            {materials.map((m) => (
              <li key={m.id}>{item(m.product_label, m.material)}：<Supplier m={m} /></li>
            ))}
          </ul>
        </div>
      )}
      {supplies.length > 0 && (
        <div>
          <h3 className="font-medium">供應給</h3>
          <ul className="list-disc pl-5">
            {supplies.map((m) => (
              <li key={m.id}>
                {m.buyer ? <Link href={`/shops/${m.buyer.slug}`} className="text-primary-strong underline underline-offset-4">{m.buyer.name}</Link> : "—"}
                ：{item(m.product_label, m.material)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
