"use server";

import { redirect } from "next/navigation";
import { siteOrigin } from "@/lib/auth/origin";
import { AUTH_PROVIDERS, canUnlink, enabledProviders, isAuthProviderKey, linkFailure } from "@/lib/auth/providers";
import { loginPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";

const failure = "/me?link_error=1";

async function identityRequest(form: FormData) {
  const session = await getSessionUser();
  if (!session) redirect(loginPath("/me"));
  const key = form.get("provider");
  if (!isAuthProviderKey(key)) redirect(failure);
  return { auth: session.supabase.auth, key, provider: AUTH_PROVIDERS[key].supabaseId };
}

export async function linkProvider(form: FormData) {
  const { auth, key, provider } = await identityRequest(form);
  if (!enabledProviders()[key]) redirect(failure);
  const redirectTo = `${await siteOrigin()}/auth/callback?link=${key}&next=%2Fme`;
  const result = await auth.linkIdentity({
    provider, options: { redirectTo, skipBrowserRedirect: true },
  }).catch(() => null);
  if (!result?.data?.url || result.error) redirect(linkFailure(key, result?.error?.code));
  redirect(result.data.url);
}

export async function unlinkProvider(form: FormData) {
  const { auth, key, provider } = await identityRequest(form);
  const result = await auth.getUserIdentities().catch(() => null);
  const identities = result?.data?.identities;
  const target = identities?.find((item) => item.provider === provider);
  if (!identities || !target || !canUnlink(key, identities.map((item) => item.provider))) redirect(failure);
  const removed = await auth.unlinkIdentity(target).catch(() => null);
  if (!removed || removed.error) redirect(failure);
  redirect(`/me?unlinked=${key}`);
}
