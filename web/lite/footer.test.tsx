import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readCouncil } from "./data";
import example from "./example.json";
import { LiteFooter } from "./footer";

describe("自治体共通フッター", () => {
  it.each([
    "見本市",
    "見本町",
    "見本村",
  ])("%sの公開設定を反映する", (cityName) => {
    const { site } = readCouncil({
      ...example,
      site: {
        ...example.site,
        cityName,
        name: "みらい議会＠" + cityName,
        operatorDisclosure: "有志の会",
        councilUrl: "https://example.org/council",
        dataSourceUrl: "https://example.org/repo",
        contactUrl: "https://example.org/contact",
      },
    });
    const html = renderToStaticMarkup(
      <LiteFooter site={site} base="/demo/hard" />
    );
    for (const word of [
      cityName + "議会",
      site.name,
      site.operator,
      site.updated,
      "有志の会",
      "これは政党チームみらいが運営しているものではありません",
      "AGPL-3.0",
      "要約にはAIを活用しています。",
    ])
      expect(html).toContain(word);
    for (const href of [
      site.sourceCodeUrl,
      site.dataSourceUrl,
      site.contactUrl,
      site.councilUrl,
      "https://gikai.team-mir.ai/",
      "/demo/hard/faq/",
      "/demo/hard/terms/",
      "/demo/hard/privacy/",
    ])
      expect(html).toContain(`href="${href}"`);
  });
  it("独自のサービス名から議会名を推測しない", () => {
    const { site } = readCouncil({
      ...example,
      site: {
        ...example.site,
        cityName: undefined,
        name: "みらい議会（見本市版）",
      },
    });
    const html = renderToStaticMarkup(<LiteFooter site={site} base="" />);
    expect(html).toContain("議会の公開資料");
    expect(html).not.toContain(site.name + "議会");
  });
  it("任意項目なしでも地域固有のリンクを混ぜない", () => {
    const { site } = readCouncil({
      ...example,
      site: { ...example.site, usesAI: false },
    });
    const html = renderToStaticMarkup(<LiteFooter site={site} base="" />);
    expect(html).toContain('href="/faq/"');
    expect(html).toContain(site.sourceCodeUrl);
    expect(html).not.toMatch(
      /お問い合わせ|公式サイト<|のデータ<|要約にはAI|草加市|undefined/
    );
  });
});
