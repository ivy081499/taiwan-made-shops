import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { COPY, GOV_ATTRIBUTION } from "@/lib/copy";
import { CERT_SCHEMES, ORIGIN_VERIFICATIONS, type CertScheme, type OriginLevel, type OriginVerification } from "@/lib/types";
import { EXTERNAL_REL } from "@/lib/validation/url";

export type OriginCert = { id: string; scheme: CertScheme; certNo: string; validUntil: string | null; valid: boolean };

export type OriginInfoCardProps = {
  levels: OriginLevel[];
  verification: OriginVerification;
  certs: OriginCert[];
  /** 店家頁最多 3 筆，多的收在「看全部 N 項」 */
  maxCerts?: number;
  note: string | null;
  /** 已經過 safeExternalHref */
  evidenceHref: string | null;
  /** 有政府資料時顯示出處（授權條件，一定要放） */
  showGovAttribution: boolean;
};

const VERIFY_BASIS: Record<OriginVerification, string> = {
  official: "對得上經濟部 MIT 微笑標章通過驗證的產品資料。",
  evidence: "有原產地標示照片、工廠登記或製程照片等證據。",
  self_declared: "目前只有店家或新增者的說明，還沒有其他證據。",
};

// 產地說明卡：等級、可信度與依據（官方驗證列標章編號與效期，過期灰色）、產地說明、證據來源、政府資料出處
export function OriginInfoCard({
  levels,
  verification,
  certs,
  maxCerts = 3,
  note,
  evidenceHref,
  showGovAttribution,
}: OriginInfoCardProps) {
  const shown = certs.slice(0, maxCerts);
  const rest = certs.slice(maxCerts);
  return (
    <Card>
      <section aria-labelledby="origin-card-title" className="flex flex-col gap-4">
        <h2 id="origin-card-title" className="text-lg font-semibold">
          {COPY.shop.originCardTitle}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {levels.map((o) => (
            <OriginBadge key={o} level={o} />
          ))}
        </div>
        <div>
          <Badge tone={verification === "official" ? "success" : "neutral"}>{ORIGIN_VERIFICATIONS[verification]}</Badge>
          <p className="mt-2 text-sm text-text-muted">{VERIFY_BASIS[verification]}</p>
        </div>

        {certs.length > 0 && (
          <div>
            <ul className="flex flex-col gap-1 text-sm">{shown.map((c) => <CertLine key={c.id} cert={c} />)}</ul>
            {rest.length > 0 && (
              <details className="mt-1 text-sm">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary-strong">
                  看全部 {certs.length} 項
                </summary>
                <ul className="flex flex-col gap-1">{rest.map((c) => <CertLine key={c.id} cert={c} />)}</ul>
              </details>
            )}
          </div>
        )}

        {note && <p className="whitespace-pre-line text-text">{note}</p>}

        {evidenceHref && (
          <a
            href={evidenceHref}
            target="_blank"
            rel={EXTERNAL_REL}
            className="inline-flex min-h-11 items-center self-start text-sm text-primary-strong underline underline-offset-4"
          >
            {COPY.shop.evidenceLink}
            <span className="sr-only">（另開分頁）</span>
          </a>
        )}

        {showGovAttribution && (
          <p className="border-t border-border pt-3 text-xs text-text-muted">
            {GOV_ATTRIBUTION.mit_smile.replace(GOV_ATTRIBUTION.licenseUrl, "")}
            <a href={GOV_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer" className="break-all underline">
              {GOV_ATTRIBUTION.licenseUrl}
            </a>
          </p>
        )}
      </section>
    </Card>
  );
}

function CertLine({ cert }: { cert: OriginCert }) {
  return (
    <li className={cert.valid ? "text-text" : "text-text-muted"}>
      {CERT_SCHEMES[cert.scheme]} 第 {cert.certNo} 號
      {cert.validUntil ? `，${COPY.shop.certValidUntil} ${cert.validUntil}` : ""}
      {!cert.valid && `（${COPY.shop.certExpired}）`}
    </li>
  );
}
