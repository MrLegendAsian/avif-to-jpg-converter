import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AVIF to JPG Converter",
  description: "Convert multiple AVIF images to JPG quickly and privately.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
