"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { completeOnboarding, type AccountFormState } from "@/lib/actions/account";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { nicknameSchema } from "@/lib/validation/account";

const C = COPY_ACCOUNT.onboarding;

// 暱稱＋兩個不預設勾選的同意框；兩個都勾、暱稱合格才能按「完成」（server action 會再驗一次）
export function OnboardingForm({ defaultNickname, next }: { defaultNickname: string; next: string }) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(completeOnboarding, {});
  const [nickname, setNickname] = useState(defaultNickname);
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    if (!state.ok) return;
    toast.show(C.done);
    router.replace(state.next ?? "/");
    router.refresh();
  }, [state, toast, router]);

  const nicknameCheck = nicknameSchema.safeParse(nickname);
  const nicknameError =
    state.errors?.displayName ?? (nickname && !nicknameCheck.success ? nicknameCheck.error.issues[0]?.message : undefined);
  const canSubmit = terms && privacy && nicknameCheck.success && !pending;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <Input
        name="displayName"
        label={C.nicknameLabel}
        hint={C.nicknameHint}
        error={nicknameError}
        required
        maxLength={30}
        autoComplete="nickname"
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
      />

      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">{C.mustCheck}</legend>
        <Checkbox
          name="acceptTerms"
          checked={terms}
          onChange={(e) => setTerms(e.target.checked)}
          aria-describedby={state.errors?.acceptTerms ? "accept-terms-error" : undefined}
          label={
            <>
              {C.acceptTermsBefore}
              <Link href="/terms" target="_blank" className="underline">
                {C.termsLink}
              </Link>
            </>
          }
        />
        {state.errors?.acceptTerms && (
          <p id="accept-terms-error" className="text-sm text-danger">
            {state.errors.acceptTerms}
          </p>
        )}
        <Checkbox
          name="acceptPrivacy"
          checked={privacy}
          onChange={(e) => setPrivacy(e.target.checked)}
          aria-describedby={state.errors?.acceptPrivacy ? "accept-privacy-error" : undefined}
          label={
            <>
              {C.acceptPrivacyBefore}
              <Link href="/privacy" target="_blank" className="underline">
                {C.privacyLink}
              </Link>
            </>
          }
        />
        {state.errors?.acceptPrivacy && (
          <p id="accept-privacy-error" className="text-sm text-danger">
            {state.errors.acceptPrivacy}
          </p>
        )}
      </fieldset>

      {!(terms && privacy) && <p className="text-sm text-text-muted">{C.mustCheck}</p>}
      {state.message && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}

      <Button type="submit" disabled={!canSubmit} loading={pending}>
        {C.submit}
      </Button>
    </form>
  );
}
