import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Parisienne } from "next/font/google";
import { Toaster } from "@/components/toaster";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const parisienne = Parisienne({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-parisienne",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "YuleRSVP · Holiday party invitations",
    template: "%s · YuleRSVP",
  },
  description:
    "Beautiful Christmas party invitations with private reply links. Guests open an animated envelope, reply in a tap, and you see every answer in one place.",
  applicationName: "YuleRSVP",
  appleWebApp: {
    capable: true,
    title: "YuleRSVP",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#12261c",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${parisienne.variable} h-full`}
    >
      <body className="min-h-full bg-cream font-sans text-pine antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
