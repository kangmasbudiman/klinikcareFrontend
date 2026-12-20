import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";
import { Providers } from "@/providers";
import { THEME_PRESET_SCRIPT } from "@/lib/theme-presets";

const urbanist = Urbanist({
  subsets: ["latin"],
  variable: "--font-urbanist",
});

export const metadata: Metadata = {
  title: "Clinexa - Bicara. Catat. Sembuhkan.",
  description:
    "Sistem manajemen klinik berbasis AI dengan fitur lengkap untuk mengelola pasien, rekam medis, farmasi, dan operasional klinik",
  icons: {
    icon: "/logo/clinexa-icon-32x32.png",
    apple: "/logo/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={urbanist.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_PRESET_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
