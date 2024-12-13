import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { WebSocketProvider } from "@/components/WebSocketProvider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "MedInsight — Clinical AI Platform",
  description: "Production-grade AI-enabled healthcare intelligence platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning className={`${inter.variable} font-sans antialiased bg-slate-50 text-slate-900`}>
        <WebSocketProvider clientId="dashboard">
          {children}
        </WebSocketProvider>
      </body>
    </html>
  );
}
