import type { Metadata } from "next";
import { Noto_Sans_TC } from "next/font/google";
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
