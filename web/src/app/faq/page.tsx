import type { Metadata } from "next";
import { Container } from "@/components/layouts/container";
import {
  LegalPageLayout,
  LegalParagraph,
  LegalSectionTitle,
} from "@/components/layouts/legal-page-layout";
import { siteConfig } from "@/config/site.config";
import { faqs } from "@/features/faq/faq-items";

export const metadata: Metadata = {
  title: `よくあるご質問 | ${siteConfig.siteName}`,
  description: `${siteConfig.siteName}に関するよくあるご質問`,
};

export default function FaqPage() {
  return (
    <LegalPageLayout
      title="よくあるご質問"
      description={`${siteConfig.siteName}に関するよくあるご質問をまとめています。`}
      className="pt-24 md:pt-12"
    >
      <Container className="space-y-10">
        {faqs
          .filter((faq) => !faq.requiresChat || siteConfig.features.aiChat)
          .map((faq) => (
            <section key={faq.question} className="space-y-3">
              <LegalSectionTitle>{faq.question}</LegalSectionTitle>
              <LegalParagraph>{faq.answer}</LegalParagraph>
            </section>
          ))}
      </Container>
    </LegalPageLayout>
  );
}
