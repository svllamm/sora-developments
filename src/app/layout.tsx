import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import "./globals.css";
import { PersistentCanvas } from "@/components/three/PersistentCanvas";
import { LenisScrollManager } from "@/components/layout/LenisScrollManager";
import { Navbar } from "@/components/layout/Navbar";

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700"],
  variable: "--font-hanken-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SORA — Urban Developments",
  description:
    "Architectural real estate development portfolio. Explore Sora One from twilight massing and glowing blueprint to interactive floor plates.",
};

export const viewport: Viewport = {
  themeColor: "#1C121B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={hankenGrotesk.variable}>
      <body className="min-h-dvh bg-dusk text-ink antialiased">
        <LenisScrollManager />
        <PersistentCanvas />
        <Navbar />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
