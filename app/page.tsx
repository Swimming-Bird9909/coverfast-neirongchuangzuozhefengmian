import { getTranslations } from "next-intl/server";
import { HomePage } from "@/components/home/home-page";

export const metadata = { alternates: { canonical: "https://coverfast.wezzik.app/" } };

export default async function Page() {
  const t = await getTranslations("meta");
  const app = {
    "@context": "https://schema.org", "@type": "WebApplication",
    name: "CoverFast", url: "https://coverfast.wezzik.app/",
    description: t("description"), applicationCategory: "DesignApplication",
    operatingSystem: "Web"
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app).replace(/</g, "\\u003c") }} />
      <HomePage />
    </>
  );
}
