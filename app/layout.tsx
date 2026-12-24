import type { Metadata, Viewport } from "next";
import "./globals.css";

/**
 * Metadata, including the card this link shows when it is shared.
 *
 * It is shared on WhatsApp more than anywhere else, and an unfurled link
 * with no image is the difference between a demo that looks finished and
 * one that looks like a staging URL. `metadataBase` has to be absolute or
 * the card resolves against localhost in previews and shows nothing.
 */
export const metadata: Metadata = {
  metadataBase: new URL("https://uniser-3-d-demo.vercel.app"),
  title: "Uniser SmartSpaces — Interactive Demo",
  description:
    "Lighting, shading, climate and AV as one state — ten path-traced rooms, relit in real time. Illuminate. Automate. Transform.",
  openGraph: {
    type: "website",
    siteName: "Uniser SmartSpaces",
    title: "Uniser SmartSpaces — Interactive Demo",
    description:
      "Lighting, shading, climate and AV as one state — ten path-traced rooms, relit in real time.",
    images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: "Uniser SmartSpaces" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Uniser SmartSpaces — Interactive Demo",
    description:
      "Lighting, shading, climate and AV as one state — ten path-traced rooms, relit in real time.",
    images: ["/brand/og.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The demo is a fixed-layout instrument, not a document. Pinch-zooming it
  // mid-pitch only ever happens by accident.
  maximumScale: 1,
  themeColor: "#0a0b0e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-full bg-shell-950 text-shell-200 antialiased">
        {children}
      </body>
    </html>
  );
}
