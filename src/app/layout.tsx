import type { Metadata } from "next";
import { Noto_Sans_TC } from "next/font/google";
// 標題明體：Google 字型的明體在 next/font 打包會失敗，改用自帶字檔（依 unicode-range 分段載入）
import "@fontsource/noto-serif-tc/600.css";
import "@fontsource/noto-serif-tc/700.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ToastProvider } from "@/components/ui/Toast";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

const notoSansTC = Noto_Sans_TC({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-sans-tc",
});

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s｜${SITE_NAME}`,
  },
  description: SITE_TAGLINE,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant-TW" className={notoSansTC.variable}>
      <body className="flex min-h-screen flex-col bg-bg text-text antialiased">
        <ToastProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-content flex-1 px-4 py-section">{children}</main>
          <SiteFooter />
        </ToastProvider>
      </body>
    </html>
  );
}
