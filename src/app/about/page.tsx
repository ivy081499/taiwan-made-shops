import type { Metadata } from "next";
import { ORIGIN_LEVELS } from "@/lib/types";

export const metadata: Metadata = { title: "關於" };

export default function AboutPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">關於這個網站</h1>
      <p className="text-stone-700">
        這裡收錄在台灣製造商品的店家，幫你在購買前就知道東西是不是真的台灣做的。
      </p>
      <h2 className="text-lg font-semibold">產地等級怎麼看</h2>
      <ul className="list-disc space-y-1 pl-5 text-stone-700">
        {Object.values(ORIGIN_LEVELS).map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
      <p className="text-sm text-stone-500">
        目前產地等級由店家或收錄者申報，之後會加入使用者評論的「產地可信度」分數。
      </p>
    </div>
  );
}
