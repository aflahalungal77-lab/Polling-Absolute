import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Polling Absolute",
  description: "A simple platform for community polls."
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
