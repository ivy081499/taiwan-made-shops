import { serializeJsonLd } from "./seo";

// 結構化資料。內容先經 serializeJsonLd 把 < > & 轉成 \uXXXX，使用者文字跑不出 <script>。
// 這是全站唯一允許的 dangerouslySetInnerHTML（JSON-LD 必須是原始文字，React 一般輸出會把它轉成 HTML 實體而失效）。
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
