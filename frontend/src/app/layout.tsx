import type { Metadata } from "next";
import "@/app/globals.css";
import { Provider } from "./providers";
import { Inter, Fira_Code } from "next/font/google";
import { homeTitle, homeDescription, siteOrigin, privateRobots } from "@/features/marketing/seo";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const fira = Fira_Code({
  subsets: ["latin"],
  variable: "--font-fira",
});

export const metadata: Metadata = {
  title: { default: homeTitle, template: "%s | CodeSprint" },
  description: homeDescription,
  metadataBase: new URL(siteOrigin),
  // Public pages explicitly opt in; account and unknown routes are not search landing pages.
  robots: privateRobots,
  verification: { google: "googlef582d1b77f15bc91" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${fira.variable}`}>
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
