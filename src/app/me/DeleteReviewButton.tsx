"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { deleteMyReview, type AccountFormState } from "@/lib/actions/account";
import { COPY_ACCOUNT } from "@/lib/copy-account";

const C = COPY_ACCOUNT.me;

// 「刪除」評論：先跳確認
export function DeleteReviewButton({ reviewId }: { reviewId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AccountFormState, FormData>(deleteMyReview, {});
  const toast = useToast();

  useEffect(() => {
    if (state.ok) {
      setOpen(false);
      toast.show(C.reviewDeleted);
    } else if (state.message) {
      toast.show(state.message);
    }
  }, [state, toast]);

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        {C.delete}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={C.deleteReviewTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {C.cancel}
            </Button>
            <form action={action}>
              <input type="hidden" name="reviewId" value={reviewId} />
              <Button type="submit" variant="danger" loading={pending}>
                {C.deleteReviewConfirm}
              </Button>
            </form>
          </>
        }
      >
        <p>{C.deleteReviewBody}</p>
      </Dialog>
    </>
  );
}
