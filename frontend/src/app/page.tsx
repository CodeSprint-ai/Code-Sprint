import { LandingPage } from "@/features/landing";
import { WebAppJsonLd } from "@/features/shared/components/JsonLd";
import { homeTitle, homeDescription, publicPageMetadata } from "@/features/marketing/seo";

export const metadata = publicPageMetadata("/", homeTitle, homeDescription);

export default function Home() {
  return (
    <>
      <WebAppJsonLd />
      <LandingPage />
    </>
  );
}
