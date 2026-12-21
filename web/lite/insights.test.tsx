import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readCouncil } from "./data";
import example from "./example.json";
import { Budget, InsightsNav, Themes } from "./insights";

const row = { year: 2025, total: 100, expenses: { 教育費: 80, 民生費: 20 } };
const theme = {
  id: "schools",
  name: "学校",
  steps: [{ sessionId: "s1", text: "給食" }],
};
describe("横断ページ", () => {
  it("10番目の費目も最初の費目と異なる色にする", () => {
    const expenses = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => ["費目" + i, 10])
    );
    const html = render(<Budget budgets={[{ ...row, expenses }]} />);
    expect(html).toContain("color-mix(in srgb, var(--li-expense-0)");
  });
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])("予算 %s テーマ %s", (budget, themes) => {
    const html = render(
      <InsightsNav budget={budget} themes={themes} base="/city/hard" />
    );
    expect(html.includes("/city/hard/budget/")).toBe(budget);
    expect(html.includes("/city/hard/themes/")).toBe(themes);
    if (!budget && !themes) expect(html).toBe("");
  });
  it("新しい年度から表示し、欠けている年度は比較しない", () => {
    const { budgets } = readCouncil({
      ...example,
      budgets: [
        row,
        {
          ...row,
          year: 2026,
          total: 120,
          expenses: { 教育費: 100, 民生費: 20 },
        },
        { ...row, year: 2023, total: 50, expenses: { 民生費: 50 } },
      ],
    });
    const html = render(<Budget budgets={budgets} />);
    expect(html.indexOf("2026年度")).toBeLessThan(html.indexOf("2025年度"));
    expect(html).toContain("＋20.0%");
    expect(html).not.toContain("＋100.0%");
    expect(html).toContain("教育費 83.3%");
  });
  it("年度重複・合計不一致・不適切なURL・存在しない会期を拒否する", () => {
    expect(() => readCouncil({ ...example, budgets: [row, row] })).toThrow(
      /年度重複/
    );
    expect(() =>
      readCouncil({ ...example, budgets: [{ ...row, total: 30 }] })
    ).toThrow(/費目合計/);
    expect(() =>
      readCouncil({
        ...example,
        budgets: [{ ...row, sourceUrl: "javascript:alert(1)" }],
      })
    ).toThrow();
    expect(() =>
      readCouncil({
        ...example,
        themes: [{ ...theme, steps: [{ sessionId: "none", text: "a" }] }],
      })
    ).toThrow(/sessionId/);
  });
  it("会期を日付順に並べ公開データのあるリンクだけ表示する", () => {
    const { themes } = readCouncil({
      ...example,
      council_sessions: [
        ...example.council_sessions,
        { id: "s2", name: "1月", start_date: "2027-01-01" },
      ],
      themes: [
        {
          ...theme,
          steps: [
            ...theme.steps,
            { sessionId: "s2", text: "改定案は1億2,000万円。" },
          ],
        },
      ],
    });
    expect(themes[0].steps[0].sessionId).toBe("s2");
    const html = render(
      <Themes
        themes={themes}
        base="/test"
        sessions={["s1", "s2"].map((id) => ({
          id,
          name: id,
          slug: id,
          hasQuestions: false,
          hasBills: true,
          council_url: null,
        }))}
      />
    );
    expect(html).toContain("/test/sessions/s2/bills/");
    expect(html).toContain("直近の掲載会期");
    expect(html).toContain("<strong>1億2,000万円</strong>");
    expect(html).toContain("これまでの議論");
    expect(html.indexOf("/test/sessions/s2/bills/")).toBeLessThan(
      html.indexOf("/test/sessions/s1/bills/")
    );
    expect(html).not.toContain("/questions/");
  });
});
