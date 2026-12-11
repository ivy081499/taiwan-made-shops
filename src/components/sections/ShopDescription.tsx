export type ShopDescriptionProps = { title: string; text: string | null };

// 店家介紹：一律純文字（React 自動跳脫），保留換行；不支援 HTML 或 Markdown
export function ShopDescription({ title, text }: ShopDescriptionProps) {
  if (!text) return null;
  return (
    <section aria-labelledby="shop-description">
      <h2 id="shop-description" className="mb-2 text-lg font-semibold">
        {title}
      </h2>
      <p className="whitespace-pre-line break-words text-text">{text}</p>
    </section>
  );
}
