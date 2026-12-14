"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { updateNickname, type AccountFormState } from "@/lib/actions/account";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { nicknameSchema } from "@/lib/validation/account";

const C = COPY_ACCOUNT.me;

// 暱稱與「編輯暱稱」：按了才展開表單
export function NicknameEditor({ displayName }: { displayName: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(displayName);
  const [state, action, pending] = useActionState<AccountFormState, FormData>(updateNickname, {});
  const toast = useToast();

  useEffect(() => {
    if (!state.ok) return;
    toast.show(C.nicknameSaved);
    setEditing(false);
  }, [state, toast]);

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold break-all">{displayName}</h1>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setValue(displayName);
            setEditing(true);
          }}
        >
          {C.editNickname}
        </Button>
      </div>
    );
  }

  const check = nicknameSchema.safeParse(value);
  const error = state.errors?.displayName ?? (!check.success ? check.error.issues[0]?.message : undefined);

  return (
    <form action={action} className="flex max-w-md flex-col gap-3" noValidate>
      <h1 className="sr-only">{displayName}</h1>
      <Input
        name="displayName"
        label={COPY_ACCOUNT.onboarding.nicknameLabel}
        hint={COPY_ACCOUNT.onboarding.nicknameHint}
        error={error}
        required
        maxLength={30}
        autoComplete="nickname"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      {state.message && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={!check.success} loading={pending}>
          {C.saveNickname}
        </Button>
        <Button variant="ghost" onClick={() => setEditing(false)}>
          {C.cancel}
        </Button>
      </div>
    </form>
  );
}
