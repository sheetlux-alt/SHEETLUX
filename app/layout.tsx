import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://sheetlux.in"),
  title: {
    default: "SheetLux — Print shops near you",
    template: "%s · SheetLux",
  },
  description:
    "Find a print shop, upload your document and get it printed. SheetLux connects you with verified Xerox shops with clear, per-shop prices.",
  openGraph: {
    title: "SheetLux",
    description: "Find a print shop. Upload your document. Get it printed.",
    url: "https://sheetlux.in",
    siteName: "SheetLux",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#123d32",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
