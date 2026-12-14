import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginPath, onboardingPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_SHOP_NEW } from "@/lib/copy-shop-new";
import { getCategories, subCategories } from "@/lib/data/categories";
import { getMyProfile, needsOnboarding } from "@/lib/data/me";
import { NewShopForm } from "./NewShopForm";

export const metadata: Metadata = { title: COPY_SHOP_NEW.title, robots: { index: false } };
// 要看登入狀態，不能預先產生
export const dynamic = "force-dynamic";

const C = COPY_SHOP_NEW;

// 建議店家（M9，spec/02-pages.md「建議店家」）：已登入且同意目前版本條款才能用
export default async function NewShopPage() {
  const session = await getSessionUser();
  if (!session) redirect(loginPath("/shops/new"));
  if (await needsOnboarding(session.supabase, session.user.id)) redirect(onboardingPath("/shops/new"));
  const profile = await getMyProfile(session.supabase, session.user.id);

  const categories = subCategories(await getCategories()).map((c) => ({ value: c.slug, label: c.name }));

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{C.title}</h1>
        <p className="text-text-muted">{C.lead}</p>
      </div>
      {profile?.is_banned ? (
        <p role="status" className="rounded-md border border-warning bg-warning-surface px-3 py-2 text-text">
          {C.errors.cannotPost}
        </p>
      ) : (
        <NewShopForm categories={categories} />
      )}
    </div>
  );
}
