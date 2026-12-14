import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";
import { signOut } from "@/lib/actions/auth";
import { loginPath, onboardingPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { getMyProfile, getMySuggestedShops } from "@/lib/data/me";
import type { MySuggestedShop } from "@/lib/types";
import { DeleteAccountButton } from "./DeleteAccountButton";
import { NicknameEditor } from "./NicknameEditor";

export const metadata: Metadata = { title: COPY_ACCOUNT.me.title, robots: { index: false } };
// 本人資料，不能被預先產生或快取
export const dynamic = "force-dynamic";

const C = COPY_ACCOUNT.me;

function ShopList({ shops }: { shops: MySuggestedShop[] }) {
  if (shops.length === 0) {
    return <EmptyState title={C.shopsEmpty} actions={<ButtonLink href="/shops/new">{C.suggestShop}</ButtonLink>} />;
  }
  return (
    <ul className="flex flex-col gap-3">
      {shops.map((s) => (
        <li key={s.id}>
          <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {s.status === "published" ? (
                <Link href={`/shops/${s.slug}`} className="font-medium underline">
                  {s.name}
                </Link>
              ) : (
                <span className="font-medium">{s.name}</span>
              )}
              <Badge tone={s.confirmed_via ? "success" : "neutral"}>{s.confirmed_via ? C.confirmed : C.unconfirmed}</Badge>
              <Badge tone={s.status === "published" ? "success" : "warning"}>{C.shopStatus[s.status]}</Badge>
            </div>
            {s.status !== "published" && s.status_reason && (
              <p className="text-sm text-text">
                {C.hiddenReason}
                {s.status_reason}
              </p>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}

function AccountPanel({ provider }: { provider: string | undefined }) {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{C.loginMethod}</h2>
        <p>{(provider && C.providers[provider]) || C.unknownProvider}</p>
        <form action={signOut}>
          <input type="hidden" name="next" value="/" />
          <Button type="submit" variant="secondary">
            {C.signOut}
          </Button>
        </form>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{C.downloadTitle}</h2>
        <p className="text-sm text-text-muted">{C.downloadBody}</p>
        <div>
          {/* 一般連結：route handler 回 JSON 附件，不需要 JS */}
          <a href="/me/export" download className={buttonClass("secondary")}>
            {C.download}
          </a>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{C.deleteAccountTitle}</h2>
        <p className="text-sm text-text-muted">{C.deleteAccountBody}</p>
        <div>
          <DeleteAccountButton />
        </div>
      </section>
    </div>
  );
}

export default async function MePage() {
  const session = await getSessionUser();
  if (!session) redirect(loginPath("/me"));
  const { supabase, user } = session;

  const profile = await getMyProfile(supabase, user.id);
  if (!profile?.onboarded_at) redirect(onboardingPath("/me"));

  let shops: MySuggestedShop[] = [];
  let loadFailed = false;
  try {
    shops = await getMySuggestedShops(supabase, user.id);
  } catch {
    loadFailed = true;
  }

  const failed = <p role="alert" className="text-danger">{C.loadError}</p>;

  return (
    <div className="flex flex-col gap-6">
      <NicknameEditor displayName={profile.display_name} />
      {profile.is_banned && (
        <p role="status" className="rounded-md border border-warning bg-warning-surface px-3 py-2 text-sm text-text">
          {C.banned}
        </p>
      )}
      <Tabs
        label={C.tabsLabel}
        tabs={[
          { id: "shops", label: C.tabShops, content: loadFailed ? failed : <ShopList shops={shops} /> },
          { id: "account", label: C.tabAccount, content: <AccountPanel provider={user.app_metadata?.provider} /> },
        ]}
      />
    </div>
  );
}
