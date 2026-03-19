import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Documan - PDF Toolkit",
  description: "Browser-based PDF toolkit for merging, rescaling, and managing documents",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full">{children}</body>
    </html>
  );
}
