import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import Script from "next/script";
import { getLocale, getT, getTheme } from "@/i18n/server";
import { dirFor } from "@/i18n/dictionaries";
import "./globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

const SYSTEM_THEME_SCRIPT = `document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.appName };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [locale, theme] = await Promise.all([getLocale(), getTheme()]);
  return (
    <html
      lang={locale}
      dir={dirFor(locale)}
      data-theme={theme ?? "light"}
      suppressHydrationWarning
      className={`${plexArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-ink">
        {!theme && (
          <Script id="system-theme" strategy="beforeInteractive">
            {SYSTEM_THEME_SCRIPT}
          </Script>
        )}
        {children}
      </body>
    </html>
  );
}
