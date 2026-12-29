import type { Metadata } from "next";

export const siteOrigin = "https://code-sprint.com";
export const homeTitle = "CodeSprint | AI-Powered DSA Practice with Step-by-Step Hints";
export const homeDescription =
  "Practice data structures and algorithms online with progressive AI hints, code execution in Python, Java or C++, and feedback. Free Beta for students.";

export const award = {
  title: "First place at National Idea Bank IV (ASPIRE Pakistan, 2026)",
  announcement: "https://lnkd.in/p/dXCJhhTp",
  hallOfFame: "https://aspirepk.org/idea-bank-winners/",
} as const;

export const research = {
  title: "Code Sprint: An Interactive Learning Platform for Competitive Programming",
  url: "https://www.thesesjournal.com/index.php/1/article/view/3184",
  journal: "Spectrum of Engineering Sciences, 4(6), 1183–1189 (2026)",
} as const;

export const privateRobots = {
  index: false,
  follow: false,
  googleBot: { index: false, follow: false },
} as const;

export function publicPageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = new URL(path, siteOrigin).href;
  const socialTitle = path === "/" ? title : `${title} | CodeSprint`;
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
    openGraph: {
      title: socialTitle,
      description,
      url,
      siteName: "CodeSprint",
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: "CodeSprint AI-powered algorithm practice platform",
        },
      ],
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: ["/og-image.png"],
    },
  };
}
