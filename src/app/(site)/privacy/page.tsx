import type { Metadata } from "next";
import { Article } from "@/components/sections/Article";
import { absoluteUrl } from "@/components/sections/seo";
import { COPY } from "@/lib/copy";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: COPY.legal.privacyTitle,
  alternates: { canonical: absoluteUrl("/privacy") },};

// 草稿內文（spec/07-security.md「個資」；M5 由 Gemini 改寫，正式上線前依律師意見定稿）
const VERSION = "版本 0.2（草稿）．更新日 2026-12-16";

export default function PrivacyPage() {
  return (
    <Article title={COPY.legal.privacyTitle} meta={VERSION} notice={COPY.legal.draftNotice}>
      <section>
        <h2>一、我們收集什麼</h2>
        <p>送出網站建議時，我們會記錄建議、來源頁面、瀏覽器資訊、雜湊後的 IP，以及你選填的 Email 和附件。這些資料僅供管理員處理建議及防止濫用，不會公開。建議中的照片會移除 EXIF，影片可能保留拍攝位置。</p>
        <p>瀏覽{SITE_NAME}和寫評論都不需要登入。寫評論時，評論內容、照片、影片會公開；另外會存一份無法還原的網路位址雜湊，只用來防止灌水。登入後，只會收集：</p>
        <ul>
          <li>登入帳號（Google 或 LINE 提供的帳號識別碼與 Email）。</li>
          <li>你設定的暱稱。</li>
          <li>你建議的店家。</li>
        </ul>
        <p>我們不收集真實姓名、電話、生日，也不收身分證件影像。</p>
      </section>
      <section>
        <h2>二、怎麼使用</h2>
        <ul>
          <li>公開頁面只顯示暱稱，Email 永遠不公開。</li>
          <li>Email 只用來處理檢舉、回覆網站建議及帳號相關通知。</li>
          <li>新上傳的評論照片會自動移除 EXIF 中的拍攝位置資訊。影片可能保留拍攝位置。</li>
        </ul>
      </section>
      <section>
        <h2>三、保存與刪除</h2>
        <p>你可以隨時在「我的」頁面下載自己的資料或刪除帳號。評論沒有綁帳號，要刪除請用「檢舉與更正」。保存期間會在律師審閱後補上。</p>
      </section>
      <section>
        <h2>四、Cookie</h2>
        <p>開放登入後，網站只使用維持登入狀態必要的 Cookie，不使用廣告追蹤。</p>
      </section>
      <section>
        <h2>五、政策修改</h2>
        <p>本政策修改時會更新本頁的版本與日期。</p>
      </section>
    </Article>
  );
}
