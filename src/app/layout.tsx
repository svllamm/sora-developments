import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { PersistentCanvas } from "@/components/three/PersistentCanvas";
import { LenisScrollManager } from "@/components/layout/LenisScrollManager";
import { Navbar } from "@/components/layout/Navbar";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-fraunces",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SORA — Urban Developments",
  description:
    "Minimalist architectural real estate development portfolio. Floorplan-to-tower study in pure monochrome.",
};

export const viewport: Viewport = {
  themeColor: "#F4F4F2",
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
    <html
      lang="en"
      className={`${fraunces.variable} ${instrumentSerif.variable} ${instrumentSans.variable}`}
    >
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <LenisScrollManager />
        <PersistentCanvas />
        <Navbar />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
