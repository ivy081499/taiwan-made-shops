import type { Metadata } from "next";
import { COPY_FEEDBACK } from "@/lib/copy-feedback";
import { safePagePath } from "@/lib/validation/feedback";
import { FeedbackForm } from "./FeedbackForm";

const C = COPY_FEEDBACK;
export const metadata: Metadata = { title: C.title, robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// 網站建議（12/16）：登入或沒登入都能送，內容只有管理員看得到；?from= 記下從哪一頁來
export default async function FeedbackPage({ searchParams }: Props) {
  const sp = await searchParams;
  const from = safePagePath(Array.isArray(sp.from) ? sp.from[0] : sp.from);
  const fromPath = from && !from.startsWith("/feedback") ? from : null;

  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{C.title}</h1>
        <p className="text-text-muted">{C.lead}</p>
      </div>
      <FeedbackForm fromPath={fromPath} />
    </div>
  );
}
