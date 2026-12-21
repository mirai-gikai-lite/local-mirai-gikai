import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { adapt } from "./adapter";
import { readCouncil } from "./data";
import example from "./example.json";
import { buildPortal } from "./portal";
import { PortalHome } from "./portal-home";
import { category, days, periodFor, searchCards } from "./portal-utils";

function fixture() {
  const data = readCouncil({
    ...example,
    site: { ...example.site, home: {} },
    council_sessions: [
      ...example.council_sessions,
      {
        id: "next",
        name: "次の会期",
        start_date: "2027-01-01",
        end_date: "2027-01-10",
      },
    ],
    bills: [
      {
        ...example.bills[0],
        featureOrder: 1,
        comparison: {
          label: "料金",
          before: "100円",
          after: "200円",
          note: "変更案です",
          badge: "案",
        },
      },
      { ...example.bills[0], id: "draft", publish_status: "draft" },
    ],
  });
  return buildPortal(
    data,
    adapt(data, "2026-12-14"),
    "/city",
    "normal",
    false,
    "",
    false
  );
}
describe("自治体トップ", () => {
  it("予算、特集、直近の要約と新しい会期の質問一覧を区別する", () => {
    const q = example.general_questions[0];
    const data = readCouncil({
      ...example,
      site: { ...example.site, home: {} },
      budgets: [
        { year: 2026, total: 12500000, expenses: { 教育費: 12500000 } },
      ],
      themes: [
        {
          id: "books",
          name: "読書",
          steps: [{ sessionId: "s1", text: "図書館" }],
        },
      ],
      council_sessions: [
        ...example.council_sessions,
        { id: "next", name: "翌年の会期", start_date: "2027-01-01" },
      ],
      general_questions: [
        {
          ...q,
          topics: [
            {
              title: "取り下げ",
              outcome: "withdrawn",
              question_summary: "",
              answer_summary: "",
            },
            ...q.topics,
          ],
        },
        { ...q, id: "next-q", council_session_id: "next", topics: [] },
      ],
    });
    const portal = buildPortal(
      data,
      adapt(data, "2027-01-02"),
      "/city",
      "normal",
      false,
      "",
      false
    );
    const html = renderToStaticMarkup(<PortalHome {...portal} />);
    expect(html).toContain("125.0億円");
    expect(html).toContain("/city/themes/#books");
    expect(html).toContain("/city/questions/q1/#topic-2");
    expect(html).toContain("/city/sessions/next/questions/");
    expect(html).not.toContain("議会速報");
  });
  it("会期未登録ならリンク切れを作らない", () => {
    const html = renderToStaticMarkup(
      <PortalHome {...fixture()} sessions={[]} bills={[]} />
    );
    expect(html).not.toContain("#years");
    expect(html).toContain("データ準備中");
  });
  it("閉会日未登録でも確認済み日程までの委員会を表示し、閉会とは断定しない", () => {
    const data = readCouncil({
      ...example,
      council_sessions: [
        {
          ...example.council_sessions[0],
          end_date: null,
          schedule: [{ start: "2026-12-08", label: "委員会" }],
        },
      ],
    });
    const portal = buildPortal(
      data,
      adapt(data, "2026-12-09"),
      "/city",
      "normal",
      false,
      "",
      false
    );
    expect(portal.sessions[0].committees).toHaveLength(1);
    const html = renderToStaticMarkup(<PortalHome {...portal} />);
    expect(html).toContain("閉会日未登録");
    expect(html).not.toContain("閉会まであと");
  });
  it("会期中・閉会後・次回開会日を判定する", () => {
    const { sessions } = fixture();
    expect(periodFor(sessions, "2026-12-18")?.id).toBe("s1");
    expect(periodFor(sessions, "2026-12-21")?.id).toBe("s1");
    expect(periodFor(sessions, "2027-01-01")?.id).toBe("next");
    expect(periodFor([], "2026-12-14")).toBeUndefined();
    expect(days("2026-12-14", "2026-12-18")).toBe(4);
  });
  it("公開議案だけを会期・分類・表記ゆれで検索できる", () => {
    const { bills } = fixture();
    expect(bills).toHaveLength(1);
    expect(category(bills[0])).toBe("条例");
    expect(searchCards(bills, undefined, "第 １号", "条例")).toHaveLength(1);
    expect(searchCards(bills, "next", "", "すべて")).toHaveLength(0);
    expect(searchCards(bills, "s1", "図書", "報告")).toHaveLength(0);
  });
  it("画像と横断ページなしでも表示し、自治体のパスでリンクする", () => {
    const html = renderToStaticMarkup(<PortalHome {...fixture()} />);
    expect(html).toContain("/city/bills/b1/");
    expect(html).toContain("/city/sessions/s1/");
    expect(html).toContain("100円");
    expect(html).not.toContain("hero.webp");
    expect(html).not.toContain("/themes/");
    expect(html).not.toContain("/budget/");
    expect(html).not.toContain("草加");
  });
  it("過去の会期から当時の一覧と次の会期に移れる", () => {
    const html = renderToStaticMarkup(
      <PortalHome {...fixture()} view="session" slug="s1" />
    );
    expect(html).toContain("/city/sessions/s1/bills/");
    expect(html).toContain("/city/sessions/next/");
    expect(html).toContain("次の会期 →");
  });
  it("会期外の日程はエラーにする", () => {
    expect(() =>
      readCouncil({
        ...example,
        council_sessions: [
          {
            ...example.council_sessions[0],
            schedule: [{ label: "開会", start: "2027-12-01" }],
          },
        ],
      })
    ).toThrow(/議会日程/);
  });
});
