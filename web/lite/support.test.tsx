import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { faqs } from "../src/features/faq/faq-items";
import { SupportPage, titles } from "./support";

const site = {
  base: "/sample/hard",
  siteName: "見本市",
  operator: { name: "運営者", contactUrl: "https://example.org/contact" },
};
describe("Lite ご利用案内", () => {
  it("公開用の全質問を保持し最初だけ開く", () => {
    const items = faqs.filter((item) => !item.requiresChat);
    const html = renderToStaticMarkup(
      <SupportPage {...site} view="faq" items={items} />
    );
    expect(html.match(/<details/g)).toHaveLength(items.length);
    expect(html.match(/<details open/g)).toHaveLength(1);
    expect(html.indexOf("<details open")).toBe(html.indexOf("<details"));
    expect(html).not.toContain("対話履歴はサーバー");
    expect(html).toContain('aria-current="page">FAQ');
    expect(html).toContain(site.operator.contactUrl);
  });
  it.each([
    "privacy",
    "terms",
  ] as const)("%s の閲覧専用案内と相互リンク", (view) => {
    const html = renderToStaticMarkup(<SupportPage {...site} view={view} />);
    expect(html).toContain(titles[view] + "の詳細は準備中です。");
    expect(html).toContain("議会情報の閲覧専用");
    expect(html).toContain(site.operator.contactUrl);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    for (const route of Object.keys(titles))
      expect(html).toContain(`href="/sample/hard/${route}/"`);
    expect(html).toContain(`href="/sample/hard/${view}/" aria-current="page"`);
  });
});
