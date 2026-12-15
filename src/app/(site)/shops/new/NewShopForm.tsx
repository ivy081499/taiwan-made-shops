"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Turnstile } from "@/components/ui/Turnstile";
import { useToast } from "@/components/ui/Toast";
import { createShop, type NewShopState } from "@/lib/actions/shops";
import { COPY_SHOP_NEW } from "@/lib/copy-shop-new";
import { COUNTIES, LINK_KINDS, ORIGIN_LEVELS, SHOP_ROLES, type OriginLevel, type ShopRole } from "@/lib/types";
import { MAX_SUGGESTED_LINKS, SUGGEST_LINK_KINDS } from "@/lib/validation/shop-new";

const C = COPY_SHOP_NEW;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-danger">
      {message}
    </p>
  );
}

// 欄位順序照 spec/02-pages.md「建議店家」。server action 會再驗一次，資料庫 RLS 與 trigger 是最後一道關。
export function NewShopForm({ categories }: { categories: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState<NewShopState, FormData>(createShop, {});
  const [online, setOnline] = useState(false);
  const [linkCount, setLinkCount] = useState(1);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const toast = useToast();
  const err = state.errors ?? {};

  useEffect(() => {
    if (!state.ok) return;
    toast.show(state.warning ? `${C.done}。${state.warning}` : C.done);
    router.push("/me");
    router.refresh();
  }, [state, toast, router]);

  // 用 onSubmit 自己送，不用 <form action>：React 送完會清空表單，長表單出錯時使用者要全部重填
  function send(confirmSimilar: boolean) {
    if (!formRef.current) return;
    const fd = new FormData(formRef.current);
    if (confirmSimilar) fd.set("confirmSimilar", "on");
    startTransition(() => action(fd));
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        send(false);
      }}
      className="flex flex-col gap-5"
      noValidate
    >

      {state.message && (
        <p role="alert" className="rounded-md border border-danger px-3 py-2 text-danger">
          {state.message}
        </p>
      )}

      <Input name="name" label={C.name} required maxLength={80} error={err.name} autoComplete="off" />

      <fieldset className="flex flex-col gap-1" aria-describedby="roles-hint roles-error">
        <legend className="text-sm font-medium">{C.roles}</legend>
        <p id="roles-hint" className="text-sm text-text-muted">{C.roleHint}</p>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(SHOP_ROLES) as ShopRole[]).map((r) => (
            <Checkbox key={r} name="roles" value={r} label={SHOP_ROLES[r]} defaultChecked={r === "store"} />
          ))}
        </div>
        <FieldError id="roles-error" message={err.roles} />
      </fieldset>

      <fieldset className="flex flex-col gap-1" aria-describedby="categories-hint categories-error">
        <legend className="text-sm font-medium">{C.categories}</legend>
        <p id="categories-hint" className="text-sm text-text-muted">{C.categoriesHint}</p>
        <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3">
          {categories.map((c) => (
            <Checkbox key={c.value} name="categories" value={c.value} label={c.label} />
          ))}
        </div>
        <FieldError id="categories-error" message={err.categories} />
      </fieldset>

      <Checkbox name="isOnlineOnly" label={C.isOnlineOnly} checked={online} onChange={(e) => setOnline(e.target.checked)} />

      {!online && (
        <>
          <Select
            name="county"
            label={C.county}
            placeholder={C.countyPlaceholder}
            options={COUNTIES.map((c) => ({ value: c, label: c }))}
            error={err.county}
          />
          <Input name="address" label={C.address} maxLength={200} error={err.address} />
          <Input name="googleMapsUrl" label={C.googleMapsUrl} hint={C.googleMapsHint} type="url" inputMode="url" error={err.googleMapsUrl} />
        </>
      )}
      {online && <input type="hidden" name="county" value="" />}

      <Input name="website" label={C.website} hint={C.websiteHint} type="url" inputMode="url" placeholder="https://" error={err.website} />

      <fieldset className="flex flex-col gap-2" aria-describedby="links-hint links-error">
        <legend className="text-sm font-medium">{C.links}</legend>
        <p id="links-hint" className="text-sm text-text-muted">{C.linksHint}</p>
        {Array.from({ length: linkCount }, (_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[10rem_1fr]">
            <Select
              id={`f-linkKind-${i}`}
              name="linkKind"
              label={C.linkKind(i)}
              hideLabel
              options={SUGGEST_LINK_KINDS.map((k) => ({ value: k, label: LINK_KINDS[k] }))}
            />
            <Input id={`f-linkUrl-${i}`} name="linkUrl" label={C.linkUrl(i)} hideLabel type="url" inputMode="url" placeholder="https://" />
          </div>
        ))}
        {linkCount < MAX_SUGGESTED_LINKS && (
          <div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setLinkCount((n) => n + 1)}>
              ＋
              <span className="sr-only">{C.links}</span>
            </Button>
          </div>
        )}
        <FieldError id="links-error" message={err.links} />
      </fieldset>

      <fieldset className="flex flex-col gap-1" aria-describedby="origin-hint origin-error">
        <legend className="text-sm font-medium">{C.originLevels}</legend>
        <p id="origin-hint" className="text-sm text-text-muted">
          {C.originHint}（<Link href="/about#origin" className="underline">關於</Link>）
        </p>
        <div className="flex flex-col">
          {(Object.keys(ORIGIN_LEVELS) as OriginLevel[]).map((o) => (
            <Checkbox key={o} name="originLevels" value={o} label={ORIGIN_LEVELS[o]} />
          ))}
        </div>
        <FieldError id="origin-error" message={err.originLevels} />
      </fieldset>

      <Input name="companyName" label={C.companyName} maxLength={100} error={err.companyName} />
      <Input name="taxId" label={C.taxId} hint={C.taxIdHint} inputMode="numeric" maxLength={8} pattern="[0-9]{8}" error={err.taxId} />
      <Textarea name="originNote" label={C.originNote} hint={C.originNoteHint} maxLength={500} rows={3} error={err.originNote} />
      <Input name="evidenceUrl" label={C.evidenceUrl} type="url" inputMode="url" placeholder="https://" error={err.evidenceUrl} />

      <Turnstile resetKey={state} />

      {state.similar && state.similar.length > 0 && (
        <section role="alert" aria-labelledby="similar-title" className="flex flex-col gap-2 rounded-md border border-warning bg-warning-surface p-3">
          <h2 id="similar-title" className="font-semibold">{C.similarTitle}</h2>
          <p className="text-sm">{C.similarLead}</p>
          <ul className="list-disc pl-5">
            {state.similar.map((s) => (
              <li key={s.slug}>
                <Link href={`/shops/${s.slug}`} className="underline">
                  {s.name}
                </Link>
                {s.county ? `（${s.county}）` : null}
              </li>
            ))}
          </ul>
          <div>
            <Button type="button" variant="secondary" onClick={() => send(true)} disabled={pending}>
              {C.submitAnyway}
            </Button>
          </div>
        </section>
      )}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? C.submitting : C.submit}
        </Button>
      </div>
    </form>
  );
}
