import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/sections/Article";
import { absoluteUrl } from "@/components/sections/seo";
import { COPY, GOV_ATTRIBUTION } from "@/lib/copy";
import { SITE_NAME } from "@/lib/site";
import { ORIGIN_LEVELS, ORIGIN_VERIFICATIONS } from "@/lib/types";

export const metadata: Metadata = {
  title: "關於",
  description: COPY.about.lead,
  alternates: { canonical: absoluteUrl("/about") },
  openGraph: { title: COPY.about.title, description: COPY.about.lead, url: absoluteUrl("/about"), siteName: SITE_NAME, locale: "zh_TW", type: "website" },
};

// TODO(主線補 copy key)：本頁內文（M5 由 Gemini 改寫內文值）
const LEVEL_RULES: Record<keyof typeof ORIGIN_LEVELS, string> = {
  made_in_taiwan: "在台灣完全生產，或在台灣完成最後一次實質轉型（例如稅則號列前 6 碼改變、附加價值率超過 35%，或符合公告的重要製程）。原料可以進口。",
  processed_in_taiwan: "在台灣有加工、組裝、印花或分裝，但沒有達到實質轉型，或拿不出證據。灰色地帶先放這一級。",
  taiwan_brand: "品牌或設計在台灣，製造在國外。",
  not_taiwan: "原產地是其他國家，也沒有台灣品牌或加工成分。店家不能只標這一級。",
};

const VERIFY_RULES: Record<keyof typeof ORIGIN_VERIFICATIONS, string> = {
  official: "有效的 MIT 微笑標章編號，而且在經濟部公布的通過驗證產品清單裡。",
  evidence: "有原產地標示照片、工廠登記編號、出口原產地證明書，或製程說明附工廠照片。",
  self_declared: "只有店家或新增者的說明，這是預設值。",
};

export default function AboutPage() {
  const email = process.env.ADMIN_CONTACT_EMAIL?.trim();
  const mailOk = email && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);
  const mailHref = mailOk ? `mailto:${email}?subject=${encodeURIComponent("建議店家")}` : null;

  return (
    <Article title={COPY.about.title}>
      <section>
        <h2>網站在做什麼</h2>
        <p>{COPY.about.lead}</p>
        <p>
          每家店都標示產地等級，並說明依據：對得上政府資料的標「官方驗證」，有照片或文件的標「有證據」，其他是「店家標示」。之後會開放買過的人寫評論，回報實際買到的是哪一類產地。
        </p>
      </section>

      <section id="origin">
        <h2>產地等級怎麼判斷</h2>
        <p>判斷的關鍵是最後一次「實質轉型」在哪裡完成；原料從哪裡來、品牌是哪一國都不是決定因素。店家可以同時標多個等級，商品只有一個。</p>
        <ul>
          {(Object.keys(LEVEL_RULES) as (keyof typeof LEVEL_RULES)[]).map((k) => (
            <li key={k}>
              <strong>{ORIGIN_LEVELS[k]}</strong>：{LEVEL_RULES[k]}
            </li>
          ))}
        </ul>
        <h3 className="text-lg font-semibold">三級可信度</h3>
        <ul>
          {(Object.keys(VERIFY_RULES) as (keyof typeof VERIFY_RULES)[]).map((k) => (
            <li key={k}>
              <strong>{ORIGIN_VERIFICATIONS[k]}</strong>：{VERIFY_RULES[k]}
            </li>
          ))}
        </ul>
        <p>可信度只有管理員查證或政府資料比對能改，店家自己改不了。「已確認／未確認」是另一件事：指這家店的基本資料有沒有人查證過。</p>
        <h3 className="text-lg font-semibold">評分怎麼算</h3>
        <p>評論只有一套星等（1～5 星），代表品質；1～2 星放負評區，3～5 星放好評區。產地不另外打分數，看的是可信度等級，加上路人回報「和標示一樣」的比例。</p>
        <p>搜尋預設照可信度排序：官方驗證在前，其次有證據，再來店家標示；同一級再比回報「和標示一樣」的比例，然後比星等。</p>
      </section>

      <section id="suggest">
        <h2>怎麼建議店家</h2>
        <p>知道好的台灣製造店家？目前請寄信告訴我們店名、網址，以及產地的依據（例如包裝上的產地標示）。之後開放登入後，可以直接在網站上新增。</p>
        {mailHref ? (
          <p>
            <a href={mailHref} className="inline-flex min-h-11 items-center text-primary-strong underline underline-offset-4">
              寄信建議店家
            </a>
          </p>
        ) : (
          <p className="text-text-muted">聯絡信箱會在正式上線前公布。</p>
        )}
      </section>

      <section>
        <h2>{COPY.about.sourcesTitle}</h2>
        <p>官方驗證的資料來自政府資料開放平臺。授權不包含商標權，所以本站只寫文字「MIT 微笑標章」，不放標章圖案。</p>
        <ul>
          {GOV_ATTRIBUTION.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary-strong underline underline-offset-4">
                {s.name}
                <span className="sr-only">（另開分頁）</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-muted">
          {GOV_ATTRIBUTION.mit_smile.replace(GOV_ATTRIBUTION.licenseUrl, "")}
          <a href={GOV_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer" className="break-all underline">
            {GOV_ATTRIBUTION.licenseUrl}
          </a>
        </p>
      </section>

      <section>
        <h2>聯絡方式</h2>
        <p>
          資料有誤或要檢舉，請到<Link href="/report" className="text-primary-strong underline underline-offset-4">檢舉與更正</Link>。
          {mailOk ? (
            <>
              其他事情請寄信到{" "}
              <a href={`mailto:${email}`} className="break-all text-primary-strong underline underline-offset-4">
                {email}
              </a>
              。
            </>
          ) : null}
        </p>
      </section>
    </Article>
  );
}
