import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TradeBoard - Trading Analytics Dashboard",
  description: "Professional trading performance tracker inspired by Topstep Deathboard. Track your trades, analyze P&L, and improve your trading.",
  keywords: ["Trading", "Analytics", "P&L", "Dashboard", "Topstep", "Prop Trading"],
  authors: [{ name: "TradeBoard" }],
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased bg-[#0f0f0f] text-white min-h-screen`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
