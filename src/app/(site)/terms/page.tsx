import type { Metadata } from "next";
import { Article } from "@/components/sections/Article";
import { absoluteUrl } from "@/components/sections/seo";
import { COPY } from "@/lib/copy";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: COPY.legal.termsTitle,
  alternates: { canonical: absoluteUrl("/terms") },};

// 草稿內文（M5 由 Gemini 改寫，正式上線前律師審閱）
const VERSION = "版本 0.1（草稿）．更新日 2026-12-11";

export default function TermsPage() {
  return (
    <Article title={COPY.legal.termsTitle} meta={VERSION} notice={COPY.legal.draftNotice}>
      <section>
        <h2>一、服務內容</h2>
        <p>{SITE_NAME}整理台灣日用品店家、製造商與商品的產地資訊，並標示可信度與依據。網站上的資訊僅供參考，購買前請自行確認商品標示。</p>
      </section>
      <section>
        <h2>二、產地資訊的性質</h2>
        <ul>
          <li>「官方驗證」來自政府開放資料比對，以資料發布時的內容為準。</li>
          <li>「有證據」與「店家標示」是店家或使用者提供的說明，本站不保證其正確。</li>
          <li>發現資料有誤，可以透過「檢舉與更正」告訴我們，我們會在 7 個工作天內處理。</li>
        </ul>
      </section>
      <section>
        <h2>三、使用者發表的內容</h2>
        <p>任何人都可以寫評論，不用登入；登入後可以建議店家。發表的內容須真實、不得毀謗、不得公開他人個資，也不得張貼廣告或垃圾訊息。違反規則的內容會被隱藏或移除。</p>
      </section>
      <section>
        <h2>四、外部連結</h2>
        <p>店家的官網、社群與網路商店連結由店家或使用者提供，連到其他網站後的交易與內容，由該網站負責。</p>
      </section>
      <section>
        <h2>五、條款修改</h2>
        <p>條款修改時會更新本頁的版本與日期；重大修改會在網站上公告。</p>
      </section>
    </Article>
  );
}
