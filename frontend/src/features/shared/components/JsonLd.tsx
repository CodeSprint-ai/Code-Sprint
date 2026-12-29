import { product } from "@/features/marketing/config";
import { award, homeDescription, siteOrigin } from "@/features/marketing/seo";

export function WebAppJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteOrigin}/#website`,
        name: product.name,
        alternateName: ["CodeSprint AI", "CodeSprintAI"],
        url: `${siteOrigin}/`,
        inLanguage: "en",
      },
      {
        "@type": "WebApplication",
        "@id": `${siteOrigin}/#app`,
        name: product.name,
        url: `${siteOrigin}/`,
        description: homeDescription,
        image: `${siteOrigin}/og-image.png`,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        inLanguage: "en",
        award: award.title,
        sameAs: product.socials.map((social) => social.href),
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          description: "Free Beta",
        },
        audience: {
          "@type": "EducationalAudience",
          educationalRole: "student",
        },
        featureList: [
          "Progressive AI hints",
          "Post-submission analysis",
          "Data structures and algorithms practice",
          "Code evaluation in Python, Java and C++",
          "Learning roadmap and contest calendar",
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
    />
  );
}
