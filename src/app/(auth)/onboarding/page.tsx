import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { loginPath, safeNextPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { getMyProfile, hasAcceptedCurrentTerms } from "@/lib/data/me";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: COPY_ACCOUNT.onboarding.title, robots: { index: false } };

const C = COPY_ACCOUNT.onboarding;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined);

  // middleware 已經擋未登入；這裡再確認一次（例如 session 剛好過期）。登入完成後 callback 會再導回來
  const session = await getSessionUser();
  if (!session) redirect(loginPath(next));

  const profile = await getMyProfile(session.supabase, session.user.id);
  const accepted = await hasAcceptedCurrentTerms(session.supabase, session.user.id);
  // 已經設定過、也同意了目前版本 → 直接回去
  if (profile?.onboarded_at && accepted) redirect(next);

  const reconsent = Boolean(profile?.onboarded_at);

  return (
    <div className="flex justify-center">
      <Card className="flex w-full max-w-md flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{C.title}</h1>
          <p className="text-text-muted">{reconsent ? C.reconsentLead : C.lead}</p>
        </div>
        <OnboardingForm defaultNickname={profile?.display_name ?? ""} next={next} />
      </Card>
    </div>
  );
}
