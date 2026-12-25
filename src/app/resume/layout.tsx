import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resume Medis",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResumeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
