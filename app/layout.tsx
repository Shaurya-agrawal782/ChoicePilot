import type { Metadata } from "next";
import Script from "next/script";
import { Manrope, Inter, IBM_Plex_Mono } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import SmoothScrollProvider from "@/components/SmoothScrollProvider";
import MotionProvider from "@/components/MotionProvider";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ChoicePilot — MP B.Tech Counselling Field Guide",
  description:
    "Find MP engineering colleges by JEE Main rank, branch, and budget using official DTE MP cutoffs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${inter.variable} ${ibmPlexMono.variable} antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <Script id="cp-intro-guard" strategy="beforeInteractive">
          {`try{if(sessionStorage.getItem('cp_intro_seen')==='1'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.cpIntro='skip';}else{document.documentElement.dataset.cpIntro='play';}}catch(e){document.documentElement.dataset.cpIntro='skip';}`}
        </Script>
        <SessionProvider>
          <MotionProvider>
            <SmoothScrollProvider>{children}</SmoothScrollProvider>
          </MotionProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
