import { describe, expect, it } from "vitest";
import { readCouncil } from "./data";
import example from "./example.json";
import { renderPage } from "./page";

describe("JSON静的公開", () => {
  it("行IDが違っても同じ議案への二重投票と同じ難易度の解説を拒否する", () => {
    for (const [table, row] of Object.entries({
      bill_contents: example.bill_contents[0],
      faction_stances: { bill_id: "b1", faction_id: "f1", type: "against" },
      bill_member_stances: { bill_id: "b1", member_id: "m1", stance: "for" },
    })) {
      expect(() =>
        readCouncil({
          ...example,
          [table]: [
            { ...row, id: "a" },
            { ...row, id: "b" },
          ],
        })
      ).toThrow(/bill_id .*重複/);
    }
  });
  it("新しい会期から順に表示し、別会期の質問や議案を混ぜない", () => {
    const html = renderPage(
      readCouncil({
        ...example,
        council_sessions: [
          ...example.council_sessions,
          { id: "s2", name: "翌年の臨時会", start_date: "2027-01-12" },
        ],
      })
    );
    const first = html.split("</article>")[0];
    expect(first).toContain("翌年の臨時会");
    expect(first).not.toMatch(/市立図書館|返却ポスト/);
    expect(html).toContain("市立図書館");
  });
  it("会期、議案、解説、質問、委員会と賛否をIDで結合する", () => {
    const html = renderPage(
      readCouncil({
        ...example,
        faction_stances: [
          {
            id: "v1",
            bill_id: "b1",
            faction_id: "f1",
            type: "conditional_for",
          },
        ],
        bill_member_stances: [
          { id: "v2", bill_id: "b1", member_id: "m1", stance: "absent" },
        ],
      })
    );
    for (const label of [
      "12月定例会",
      "委員会審査中",
      "午後6時",
      "返却ポスト",
      "人員配置",
      "見本の会　条件付き賛成",
      "見本 花子　欠席",
      "noindex",
    ])
      expect(html).toContain(label);
  });
  it("下書きと予告の本文・付随データ・原文をHTMLに含めない", () => {
    const html = renderPage(
      readCouncil({
        ...example,
        bills: [{ ...example.bills[0], publish_status: "draft" }],
        general_questions: [
          { ...example.general_questions[0], publish_status: "coming_soon" },
        ],
        committee_meetings: [
          { ...example.committee_meetings[0], publish_status: "draft" },
        ],
        committee_meeting_topics: [
          { id: "t", meeting_id: "a1", title: "非公開の論点", topic_order: 1 },
        ],
      })
    );
    expect(html).not.toMatch(
      /図書館|返却ポスト|人員配置|非公開の論点|bill.pdf/
    );
  });
  it("公開対象の文字列をエスケープし原文は除外する", () => {
    const html = renderPage(
      readCouncil({
        ...example,
        general_questions: [
          {
            ...example.general_questions[0],
            summary: "<script>1</script>",
            raw_text: "内部メモ",
          },
        ],
      })
    );
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toMatch(/<script>|内部メモ/);
  });
  it("公開状態の欠落・不正なURL・重複ID・参照切れを拒否する", () => {
    const bill = example.bills[0];
    for (const change of [
      { publish_status: undefined },
      { pdf_url: "javascript:alert(1)" },
      { council_session_id: "missing" },
    ]) {
      expect(() =>
        readCouncil({ ...example, bills: [{ ...bill, ...change }] })
      ).toThrow();
    }
    expect(() => readCouncil({ ...example, bills: [bill, bill] })).toThrow(
      /重複ID/
    );
  });
});
