import './globals.css';
import type { Metadata } from "next";
import Script from "next/script";
import ScriptReinit from "./ScriptReinit";

export const metadata: Metadata = {
  // Resolves relative og:image paths (e.g. news article images) to full URLs.
  metadataBase: new URL("https://www.xflagfootball.com"),
  title: "XFlag Football",
  description: "Experience the Power & Passion of FLAG FOOTBALL",
  openGraph: {
    title: "XFlag Football",
    description: "Experience the Power & Passion of FLAG FOOTBALL",
    url: "https://www.xflagfootball.com",
    siteName: "XFlag Football",
    images: [
      {
        url: "https://www.xflagfootball.com/assets/images/og-logo.jpg",
        width: 1200,
        height: 630,
        alt: "XFlag Football",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "XFlag Football",
    description: "Experience the Power & Passion of FLAG FOOTBALL",
    images: ["https://www.xflagfootball.com/assets/images/og-logo.jpg"],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-bs-theme="light">
      <head>
        <link rel="icon" type="image/x-icon" href="/assets/images/favicon.png" />
        {/* FONTS */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap" rel="stylesheet" />

        {/* Plugins & Custom CSS */}
        <link rel="stylesheet" href="/assets/css/fontawesome_6.6.0.min.css" />
        <link rel="stylesheet" href="/assets/css/bootstrap.min.css" />
        <link rel="stylesheet" href="/assets/css/jquery.fancybox.min.css" />
        <link rel="stylesheet" href="/assets/css/owl.carousel.min.css" />
        <link rel="stylesheet" href="/assets/css/owl.theme.default.min.css" />
        <link href="https://unpkg.com/aos@2.3.1/dist/aos.css" rel="stylesheet" />
        <link rel="stylesheet" href="/assets/css/style.css" />
        <link rel="stylesheet" href="/assets/css/mobile.css" />
      </head>
      <body>
        {children}
        <ScriptReinit />

        {/* Scripts */}
        <Script src="/assets/js/jquery.min.js" strategy="beforeInteractive" />
        <Script src="/assets/js/bootstrap.bundle.min.js" strategy="beforeInteractive" />
        <Script src="/assets/js/jquery.fancybox.min.js" strategy="beforeInteractive" />
        <Script src="/assets/js/owl.carousel.min.js" strategy="beforeInteractive" />
        <Script src="https://unpkg.com/aos@2.3.1/dist/aos.js" strategy="beforeInteractive" />
        <Script src="/assets/js/custom.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
