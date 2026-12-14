import { requireAdmin } from "@/lib/auth/admin";
import { listCategoriesWithUse } from "@/lib/data/admin";
import { CategoryForm } from "../_components/EditForms";

export const metadata = { title: "類別" };

// 類別：新增、改名、排序、停用（停用前提示有幾家店在用）。代號建立後不改，避免網址失效。
export default async function AdminCategories() {
  const { supabase } = await requireAdmin();
  const cats = await listCategoriesWithUse(supabase);
  const subs = cats.filter((c) => c.parent_slug);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">類別</h1>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">新增日用品小類</h2>
        <CategoryForm v={{ sort: (subs.at(-1)?.sort ?? 0) + 10 }} isNew />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">現有類別</h2>
        <ul className="flex flex-col gap-3">
          {subs.map((c) => (
            <li key={c.slug} className={`rounded-md border border-border p-2 ${c.is_active ? "" : "bg-surface-muted"}`}>
              <CategoryForm v={c} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
