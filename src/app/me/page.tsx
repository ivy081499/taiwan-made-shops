import { linkProvider, unlinkProvider } from "@/lib/actions/identity";
import { AUTH_PROVIDERS, canUnlink, enabledProviders, isAuthProviderKey } from "@/lib/auth/providers";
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

type Query = Record<string, string | string[] | undefined>;

function AccountPanel({ providers, query }: { providers?: string[]; query: Query }) {
  const enabled = enabledProviders();
  const { linked, unlinked, conflict, link_error } = query;
  const error = isAuthProviderKey(conflict) ? C.conflict(C.providers[AUTH_PROVIDERS[conflict].supabaseId])
    : link_error ? C.linkError : null;
  const success = isAuthProviderKey(linked) && providers?.includes(AUTH_PROVIDERS[linked].supabaseId)
    ? C.linked(C.providers[AUTH_PROVIDERS[linked].supabaseId])
    : isAuthProviderKey(unlinked) && providers && !providers.includes(AUTH_PROVIDERS[unlinked].supabaseId)
      ? C.unlinked(C.providers[AUTH_PROVIDERS[unlinked].supabaseId]) : null;
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{C.loginMethod}</h2>
        {error ? <p role="alert">{error}</p> : success && <p role="status">{success}</p>}
        {!providers && <p role="alert">{C.identityError}</p>}
        {providers?.map((id) => <p key={id}>{C.linked(C.providers[id] ?? C.unknownProvider)}</p>)}
        {providers && Object.keys(AUTH_PROVIDERS).filter(isAuthProviderKey).map((key) => {
          const id = AUTH_PROVIDERS[key].supabaseId;
          const connected = providers.includes(id);
          if (connected ? !canUnlink(key, providers) : !enabled[key]) return null;
          return (
            <form key={key} action={connected ? unlinkProvider : linkProvider}>
              <input type="hidden" name="provider" value={key} />
              <Button type="submit" variant="secondary">
                {connected ? C.unlink(C.providers[id]) : C.link(C.providers[id])}
              </Button>
            </form>
          );
        })}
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

export default async function MePage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await getSessionUser();
  if (!session) redirect(loginPath("/me"));
  const { supabase, user } = session;

  const profile = await getMyProfile(supabase, user.id);
  if (!profile?.onboarded_at) redirect(onboardingPath("/me"));

  const query = await searchParams;
  const identities = supabase.auth.getUserIdentities().catch(() => null);
  let shops: MySuggestedShop[] = [];
  let loadFailed = false;
  try {
    shops = await getMySuggestedShops(supabase, user.id);
  } catch {
    loadFailed = true;
  }

  const providers = (await identities)?.data?.identities.map((item) => item.provider);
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
        defaultTab={query.linked || query.unlinked || query.conflict || query.link_error ? "account" : "shops"}
        label={C.tabsLabel}
        tabs={[
          { id: "shops", label: C.tabShops, content: loadFailed ? failed : <ShopList shops={shops} /> },
          { id: "account", label: C.tabAccount, content: <AccountPanel providers={providers} query={query} /> },
        ]}
      />
    </div>
  );
}
