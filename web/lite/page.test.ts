import { describe, expect, it } from "vitest";
import { getCurrentStep } from "../src/features/bills/shared/utils/bill-progress";
import { adapt } from "./adapter";
import { readCouncil } from "./data";
import example from "./example.json";
import { createLoaders } from "./loaders";

function view(data: ReturnType<typeof readCouncil>) {
  return adapt(data, "2026-12-14");
}

describe("JSON静的公開", () => {
  it.each([
    ["certified", "認定"],
    ["consented", "同意"],
    ["ratified", "承認"],
    ["advisory_response", "答申"],
    ["withdrawn", "撤回"],
    ["not_adopted", "不採択"],
    ["approved", "可決"],
    ["adopted", "採択"],
    ["partially_adopted", "趣旨採択"],
  ] as const)("%s を %s として独立集計する", (status, label) => {
    const model = view(
      readCouncil({
        ...example,
        bills: [{ ...example.bills[0], status }],
      })
    );
    expect(model.bills[0].status).toBe(status);
    expect(getCurrentStep(model.bills[0].status)).toBe(4);
    expect(model.summary.chips).toEqual([{ label, count: 1 }]);
    expect(model.summary.deliberatingCount).toBe(0);
  });

  it("未知の議決結果は受け付けない", () => {
    expect(() =>
      readCouncil({
        ...example,
        bills: [{ ...example.bills[0], status: "unknown_result" }],
      })
    ).toThrow();
  });

  it("会期がない場合は閉会中と断定しない", async () => {
    const loaders = createLoaders(
      view(readCouncil({ site: example.site, council_sessions: [] }))
    );
    expect(await loaders.loadTopHeroData()).toMatchObject({
      currentSession: null,
      preparing: true,
    });
    expect((await loaders.loadHomeData()).billsByTag).toEqual([]);
  });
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
  it("新しい会期から順に表示し、別会期の質問や議案を混ぜない", async () => {
    const model = view(
      readCouncil({
        ...example,
        council_sessions: [
          ...example.council_sessions,
          { id: "s2", name: "翌年の臨時会", start_date: "2027-01-12" },
        ],
      })
    );
    const loaders = createLoaders(model);
    expect(model.sessions.map((s) => s.id)).toEqual(["s2", "s1"]);
    expect(await loaders.getBillsByCouncilSession("s2")).toEqual([]);
    expect(await loaders.getGeneralQuestionsBySession("s2")).toEqual([]);
    expect((await loaders.getBillsByCouncilSession("s1"))[0].name).toContain(
      "市立図書館"
    );
  });
  it("会期、議案、解説、質問、委員会と賛否をIDで結合する", () => {
    const model = view(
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
    expect(model.hero.currentSession?.name).toBe("12月定例会");
    expect(model.bills[0].bill_content?.summary).toContain("午後6時");
    expect(model.bills[0].hard_content?.content).toContain("20時");
    expect(model.bills[0].member_stances[0]).toMatchObject({
      member: { name: "見本 花子" },
      stance: "absent",
    });
    expect(model.bills[0].faction_stances[0]).toMatchObject({
      faction: { display_name: "見本の会" },
      stance: "conditional_for",
    });
    expect(model.questions[0].topics[0].answer_summary).toContain("返却ポスト");
    expect(model.meetings[0].summary).toContain("人員配置");
  });
  it("下書きと予告の本文・付随データ・原文をHTMLに含めない", () => {
    const model = view(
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
    expect(JSON.stringify(model)).not.toMatch(
      /図書館|返却ポスト|人員配置|非公開の論点|bill.pdf/
    );
  });
  it("原文は公開用のデータに含めない", () => {
    const model = view(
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
    expect(model.questions[0]).not.toHaveProperty("raw_text");
  });
  it("非現職のプロフィールを出力せず過去の賛否に氏名だけを残す", async () => {
    const data = view(
      readCouncil({
        ...example,
        council_members: [
          {
            ...example.council_members[0],
            is_active: false,
            official_profile_url: "https://example.org/inactive",
          },
        ],
        bill_member_stances: [
          { id: "vote", bill_id: "b1", member_id: "m1", stance: "for" },
        ],
      })
    );
    expect(data.members).toEqual([]);
    expect(await createLoaders(data).getMemberDetail("m1")).toBeNull();
    expect(data.bills[0].member_stances[0].member).toMatchObject({
      slug: "",
      name: "見本 花子",
      factionName: null,
    });
    expect(JSON.stringify(data)).not.toContain("/inactive");
  });
  it("公開状態の欠落・不正なURL・重複ID・参照切れを拒否する", () => {
    const bill = example.bills[0];
    for (const change of [
      { publish_status: undefined },
      { pdf_url: "javascript:alert(1)" },
      { id: "../unsafe" },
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
