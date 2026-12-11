import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-bold">找不到這個頁面</h1>
      <Link href="/" className="mt-4 inline-block text-stone-600 underline">
        回首頁
      </Link>
    </div>
  );
}
