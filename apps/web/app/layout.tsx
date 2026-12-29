import type { Metadata, Viewport } from "next";
import {
  Bodoni_Moda,
  Geist,
  Geist_Mono,
  Instrument_Sans,
} from "next/font/google";
import {
  MaintenanceScreen,
  maintenanceMode,
} from "@/components/layout/maintenance-screen";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AuthProvider } from "@/contexts/auth-context";
import { QueryProvider } from "@/lib/data/query-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const bodoniModa = Bodoni_Moda({
  variable: "--font-bodoni-moda",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Stuttgart",
  description: "Modern Enterprise Resource Management for Logistics.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#060706" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${bodoniModa.variable} ${instrumentSans.variable} antialiased bg-canvas text-foreground`}
      >
        <ThemeProvider>
          {maintenanceMode ? (
            <MaintenanceScreen />
          ) : (
            <QueryProvider>
              <AuthProvider>{children}</AuthProvider>
            </QueryProvider>
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
