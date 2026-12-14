"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import { checkSocialClaim, startSocialClaim, submitDocumentClaim, type ClaimState } from "@/lib/actions/claims";
import { COPY_CLAIM } from "@/lib/copy-claim";

const C = COPY_CLAIM;
type Action = (p: ClaimState, fd: FormData) => Promise<ClaimState>;

function useClaimForm(fn: Action) {
  const [state, action, pending] = useActionState<ClaimState, FormData>(fn, {});
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
  return { state, pending, onSubmit, err: state.errors ?? {} };
}

function Message({ state }: { state: ClaimState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-success" : "rounded-md border border-danger px-3 py-2 text-danger"}>
      {state.message}
    </p>
  );
}

function Contact({ err, prefix }: { err: Record<string, string>; prefix: string }) {
  return (
    <>
      <Input id={`${prefix}-name`} name="contactName" label={C.contactName} required maxLength={60} autoComplete="name" error={err.contactName} />
      <Input
        id={`${prefix}-email`}
        name="contactEmail"
        label={C.contactEmail}
        hint={C.contactEmailHint}
        type="email"
        required
        autoComplete="email"
        error={err.contactEmail}
      />
    </>
  );
}

function DocsForm({ shopSlug }: { shopSlug: string }) {
  const { state, pending, onSubmit, err } = useClaimForm(submitDocumentClaim);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-text-muted">{C.methodDocsHint}</p>
      <input type="hidden" name="shopSlug" value={shopSlug} />
      <Message state={state} />
      <Contact err={err} prefix="d" />
      <Input id="d-proof" name="proof" label={C.proofFiles} hint={C.proofFilesHint} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" error={err.proof} />
      <Textarea id="d-note" name="proofNote" label={C.proofNote} rows={3} maxLength={1000} />
      <div>
        <Button type="submit" disabled={pending}>{pending ? C.submitting : C.submit}</Button>
      </div>
    </form>
  );
}

function SocialStartForm({ shopSlug, links }: { shopSlug: string; links: { id: string; label: string }[] }) {
  const { state, pending, onSubmit, err } = useClaimForm(startSocialClaim);
  if (links.length === 0) return <p>{C.noLinks}</p>;
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-text-muted">{C.methodSocialHint}</p>
      <input type="hidden" name="shopSlug" value={shopSlug} />
      <Message state={state} />
      <Contact err={err} prefix="s" />
      <Select id="s-link" name="linkId" label={C.pickLink} options={links.map((l) => ({ value: l.id, label: l.label }))} error={err.linkId} />
      <div>
        <Button type="submit" disabled={pending}>{C.getCode}</Button>
      </div>
    </form>
  );
}

export function ClaimForms({ shopSlug, links }: { shopSlug: string; links: { id: string; label: string }[] }) {
  return (
    <Tabs
      label="認領方式"
      tabs={[
        { id: "docs", label: C.methodDocs, content: <DocsForm shopSlug={shopSlug} /> },
        { id: "social", label: C.methodSocial, content: <SocialStartForm shopSlug={shopSlug} links={links} /> },
      ]}
    />
  );
}

export function SocialCheckForm({ shopSlug }: { shopSlug: string }) {
  const { state, pending, onSubmit, err } = useClaimForm(checkSocialClaim);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="shopSlug" value={shopSlug} />
      <Message state={state} />
      <Input name="postUrl" label={C.postUrl} type="url" inputMode="url" placeholder="https://" required error={err.postUrl} />
      <Input name="screenshot" label={C.screenshot} type="file" accept="image/jpeg,image/png,image/webp" error={err.screenshot} />
      <div>
        <Button type="submit" disabled={pending}>{C.check}</Button>
      </div>
    </form>
  );
}
