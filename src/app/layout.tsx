import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { isLocalPreviewMode } from "@/lib/preview";
import { LiquidBackdrop } from "@/components/ui/LiquidBackdrop";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Clinic Recall OS — Zero-OTP Consent & Smart Review OS",
  description:
    "Post-visit patient recall, DPDP zero-OTP digital consent, and smart Google review router for Dental, Veterinary, and Physiotherapy clinics.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4f8ff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preview = isLocalPreviewMode();

  const shell = (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen font-sans text-slate-900 antialiased"
      >
        <LiquidBackdrop />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );

  if (preview) {
    return shell;
  }

  return <ClerkProvider afterSignOutUrl="/">{shell}</ClerkProvider>;
}
