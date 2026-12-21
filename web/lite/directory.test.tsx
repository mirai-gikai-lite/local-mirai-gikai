import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { adapt } from "./adapter";
import { readCouncil } from "./data";
import { activities, directoryPage } from "./directory";
import example from "./example.json";
import { buildPortal } from "./portal";

function fixture() {
  const q = example.general_questions[0];
  const data = readCouncil({
    ...example,
    general_questions: [
      { ...q, questioner_id: "m1" },
      { ...q, id: "other", questioner_id: undefined },
    ],
    committee_meetings: [
      {
        ...example.committee_meetings[0],
        attendance: [{ member_id: "m1", spoke: false }],
      },
    ],
  });
  const model = adapt(data, "2026-12-09");
  const portal = buildPortal(data, model, "/city", "normal", false, "", false);
  return { model, portal };
}
describe("会期横断の活動履歴", () => {
  it("本人IDのある記録だけを数え、出席から発言を推測しない", () => {
    const { model, portal } = fixture();
    const rows = activities(model, portal, "m1");
    expect(rows).toHaveLength(2);
    expect(rows.find((x) => x.group === "委員会")?.meta).toContain("出席確認");
    expect(rows.find((x) => x.group === "委員会")?.meta).not.toContain("発言");
    expect(rows.find((x) => x.links)?.links?.[0].href).toBe(
      `/city/questions/${model.questions[0].id}/#topic-1`
    );
    expect(activities(model, portal, "missing")).toEqual([]);
  });
  it("未紐付けの人には未掲載の案内を出す", () => {
    const { model, portal } = fixture();
    const html = renderToStaticMarkup(
      directoryPage(
        { ...model, questions: [], meetings: [] },
        portal,
        "profile",
        "m1"
      ).body
    );
    expect(html).toContain("まだ掲載されていません");
    expect(html).not.toContain("0件");
  });
  it("会期名はまとめへ移動する", () => {
    const { model, portal } = fixture();
    const html = renderToStaticMarkup(
      directoryPage(model, portal, "years").body
    );
    for (const s of portal.sessions)
      expect(html).toContain(`href="/city/sessions/${s.slug}/"`);
  });
  it("未知の質問者IDを拒否する", () => {
    expect(() =>
      readCouncil({
        ...example,
        general_questions: [
          { ...example.general_questions[0], questioner_id: "ghost" },
        ],
      })
    ).toThrow(/member_id/);
  });
  it("同一開催の二重出席を拒否する", () => {
    const a = { member_id: "m1", spoke: false };
    expect(() =>
      readCouncil({
        ...example,
        committee_meetings: [
          { ...example.committee_meetings[0], attendance: [a, a] },
        ],
      })
    ).toThrow(/重複/);
  });
});
