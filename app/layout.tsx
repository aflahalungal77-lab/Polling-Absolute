import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Polling Absolute | Community Polls",
  description: "Choose a poll, cast your vote, and see the results."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
