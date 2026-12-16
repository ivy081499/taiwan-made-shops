import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { signInWithDevEmail, signInWithProvider } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { devEmailLoginEnabled, enabledProviders, type AuthProviderKey } from "@/lib/auth/providers";
import { safeNextPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { ProviderButton } from "./ProviderButton";

export const metadata: Metadata = { title: COPY_ACCOUNT.login.title, robots: { index: false } };

const C = COPY_ACCOUNT.login;
const PROVIDERS: { key: AuthProviderKey; label: string }[] = [
  { key: "google", label: C.google },
  { key: "line", label: C.line },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined);
  const hasError = sp.error !== undefined;

  // 已登入就不用再登入
  if (await getSessionUser()) redirect(next);

  const enabled = enabledProviders();
  const anyEnabled = enabled.google || enabled.line;

  return (
    <div className="flex justify-center">
      <Card className="flex w-full max-w-md flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{C.title}</h1>
          <p className="text-text-muted">{C.lead}</p>
        </div>

        {hasError && (
          <p role="alert" className="rounded-md border border-danger bg-danger-surface px-3 py-2 text-sm text-danger">
            {C.error}
          </p>
        )}

        {!anyEnabled && (
          <div role="status" className="rounded-md border border-warning bg-warning-surface px-3 py-2 text-sm text-text">
            <p className="font-medium">{C.notOpenTitle}</p>
            <p>{C.notOpenBody}</p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {PROVIDERS.map(({ key, label }) => (
            <form key={key} action={signInWithProvider} className="flex flex-col gap-1">
              <input type="hidden" name="provider" value={key} />
              <input type="hidden" name="next" value={next} />
              <ProviderButton
                label={label}
                disabled={!enabled[key]}
                describedBy={!enabled[key] && anyEnabled ? `login-${key}-note` : undefined}
              />
              {!enabled[key] && anyEnabled && (
                <p id={`login-${key}-note`} className="text-sm text-text-muted">
                  {C.providerNotReady}
                </p>
              )}
            </form>
          ))}
        </div>

        {devEmailLoginEnabled() && (
          <form action={signInWithDevEmail} className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3">
            <p className="text-sm font-medium">開發環境專用：用 Email 收登入連結</p>
            {sp.sent !== undefined && (
              <p role="status" className="text-sm text-success">
                登入連結已寄出，請到信箱點連結。
              </p>
            )}
            <input type="hidden" name="next" value={next} />
            <Input name="email" type="email" label="Email" autoComplete="email" required />
            <div>
              <Button type="submit" variant="secondary">
                寄登入連結
              </Button>
            </div>
          </form>
        )}

        <p className="text-sm text-text-muted">
          {C.agreePrefix}
          <Link href="/terms" className="underline">
            {C.terms}
          </Link>
          {C.and}
          <Link href="/privacy" className="underline">
            {C.privacy}
          </Link>
        </p>
      </Card>
    </div>
  );
}
