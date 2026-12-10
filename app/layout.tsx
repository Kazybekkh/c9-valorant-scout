import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scout Desk | VALORANT Scouting",
  description: "Review utility placement, Operator positions, and repeatable tendencies in sample VALORANT rounds.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
