import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { loginPath, onboardingPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_CLAIM } from "@/lib/copy-claim";
import { getMyClaim, isShopVerified } from "@/lib/data/claims";
import { needsOnboarding } from "@/lib/data/me";
import { getPublicShopLinks } from "@/lib/data/shop-details";
import { getShopBySlug } from "@/lib/data/shops";
import { LINK_KINDS } from "@/lib/types";
import { ClaimForms, SocialCheckForm } from "./ClaimForms";

export const metadata: Metadata = { title: COPY_CLAIM.title, robots: { index: false } };
export const dynamic = "force-dynamic";

const C = COPY_CLAIM;
const fmt = (iso: string) => new Date(iso).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", dateStyle: "medium", timeStyle: "short" });
type Props = { params: Promise<{ slug: string }> };

// 認領 /shops/[slug]/claim（M11）：文件或社群驗證碼兩種
export default async function ClaimPage({ params }: Props) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();
  const session = await getSessionUser();
  if (!session) redirect(loginPath(`/shops/${slug}/claim`));
  if (await needsOnboarding(session.supabase, session.user.id)) redirect(onboardingPath(`/shops/${slug}/claim`));

  const [verified, mine, links] = await Promise.all([
    isShopVerified(session.supabase, shop.id),
    getMyClaim(session.supabase, session.user.id, shop.id),
    getPublicShopLinks(shop.id),
  ]);
  const linkOptions = links.map((l) => ({ id: l.id, label: `${LINK_KINDS[l.kind]}：${l.url}`, url: l.url }));

  let body: React.ReactNode;
  if (mine?.status === "approved" && verified) {
    body = (
      <div className="flex flex-col gap-3">
        <p>{C.approved}</p>
        <div><ButtonLink href="/dashboard">{C.toDashboard}</ButtonLink></div>
      </div>
    );
  } else if (verified) {
    body = <p>{C.already}</p>;
  } else if (mine?.status === "pending") {
    const codeOpen =
      mine.method === "social_post" && mine.verify_code && !mine.code_used_at && mine.code_expires_at && new Date(mine.code_expires_at).getTime() > Date.now();
    const link = linkOptions.find((l) => l.id === mine.verify_link_id);
    body = codeOpen ? (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{C.codeTitle}</h2>
        <p className="font-mono text-3xl tracking-widest">{mine.verify_code}</p>
        <p>{C.codeSteps(link?.label ?? "", fmt(mine.code_expires_at!))}</p>
        <SocialCheckForm shopSlug={shop.slug} />
      </div>
    ) : (
      <p role="status">{mine.found_url && mine.method === "social_post" ? C.pendingFound : C.pending}</p>
    );
  } else {
    body = (
      <>
        {mine?.status === "rejected" && <p role="status" className="text-warning">{C.rejected(mine.review_note ?? "")}</p>}
        <ClaimForms shopSlug={shop.slug} links={linkOptions} />
      </>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{C.title}</h1>
        <p className="text-lg font-medium">{shop.name}</p>
        <p className="text-text-muted">{C.lead}</p>
      </div>
      {body}
    </div>
  );
}
