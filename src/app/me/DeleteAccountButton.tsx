"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { deleteAccount, type AccountFormState } from "@/lib/actions/account";
import { COPY_ACCOUNT } from "@/lib/copy-account";

const C = COPY_ACCOUNT.me;

// 「刪除帳號」：紅色按鈕，要在對話框再確認一次，並說明評論會怎麼處理
export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AccountFormState, FormData>(deleteAccount, {});

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        {C.deleteAccount}
      </Button>
      {state.message && !open && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={C.deleteAccountConfirmTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {C.cancel}
            </Button>
            <form action={action}>
              <input type="hidden" name="confirm" value="delete-my-account" />
              <Button type="submit" variant="danger" loading={pending}>
                {C.deleteAccountConfirm}
              </Button>
            </form>
          </>
        }
      >
        <p>{C.deleteAccountBody}</p>
        {state.message && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {state.message}
          </p>
        )}
      </Dialog>
    </>
  );
}
