import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuestionChatView } from "../src/features/general-questions/client/components/question-chat-view";
import { buildTopicGroups } from "../src/features/general-questions/shared/utils/build-topic-groups";
import { questionHeadline } from "../src/features/general-questions/shared/utils/question-preview";
import { adapt } from "./adapter";
import { readCouncil } from "./data";
import example from "./example.json";
import { buildPortal } from "./portal";
import { inspectCouncil } from "./quality";

const record_url = "https://example.org/minutes";
function fixture(fields: Record<string, string>) {
  const q = example.general_questions[0];
  const regular = q.topics[0];
  return readCouncil({
    ...example,
    general_questions: [
      {
        ...q,
        topics: [
          regular,
          { ...regular, answer_summary: "", ...fields },
          regular,
        ],
      },
    ],
  });
}
describe("答弁のない通告項目", () => {
  it("見出しは実施した質問を優先し、通告だけなら状況を明示してトップの抜粋から外す", () => {
    const data = fixture({ outcome: "withdrawn", record_url, title: "公園" });
    const model = adapt(data, "2026-01-01");
    const q = model.questions[0];
    const preview = () =>
      buildPortal(data, model, "", "normal", false, "", false).sessions[0]
        .first;
    q.topics.shift();
    expect(questionHeadline(q)).toBe("夜間の返却");
    expect(preview()?.title).toBe("夜間の返却");
    q.topics.pop();
    expect(questionHeadline(q)).toBe("【取り下げ】公園");
    expect(preview()).toBeNull();
  });
  it.each([
    ["withdrawn", "取り下げ"],
    ["time_expired", "時間切れ"],
    ["covered_elsewhere", "別の項目で質問"],
  ])("%s は通常の答弁と分けて理由と原典を表示する", (outcome, label) => {
    const data = fixture({
      outcome,
      record_url,
      question_summary: "経緯の説明",
    });
    const { warnings, sources } = inspectCouncil(data);
    expect(warnings.filter((w) => w.includes("項目2"))).toEqual([]);
    expect(sources.has(record_url)).toBe(true);
    const { questions } = adapt(data, "2026-01-01");
    const entries = buildTopicGroups(questions).flatMap((g) => g.entries);
    expect(entries.map((e) => e.outcome)).toEqual([
      undefined,
      outcome,
      undefined,
    ]);
    const html = renderToStaticMarkup(
      <QuestionChatView topics={questions[0].topics} />
    );
    expect(html).toContain(label);
    expect(html).toContain("経緯の説明");
    expect(html).toContain(record_url);
    expect(html.match(/返却ポスト/g)).toHaveLength(2);
  });
  it("通常の空欄、状況だけで会議録や説明のない項目を警告する", () => {
    expect(inspectCouncil(fixture({})).warnings).toContainEqual(
      expect.stringContaining("答弁が空欄")
    );
    const { warnings } = inspectCouncil(
      fixture({ outcome: "withdrawn", question_summary: " " })
    );
    expect(warnings).toContainEqual(expect.stringContaining("会議録URLなし"));
    expect(warnings).toContainEqual(expect.stringContaining("質問概要が空欄"));
  });
  it("不明な状況、危険なURL、答弁との矛盾を拒否する", () => {
    expect(() => fixture({ outcome: "unknown" })).toThrow();
    for (const key of [
      "answer_summary",
      "answerer_name",
      "answerer_role",
      "record_url",
    ])
      expect(() =>
        fixture({ outcome: "withdrawn", [key]: "javascript:void(0)" })
      ).toThrow();
  });
});
describe("要約の重複確認", () => {
  it("確認した組と要約にだけ適用し、変更後は再確認を促す", () => {
    const data = readCouncil(example);
    data.bills.push({ ...data.bills[0], id: "b2", bill_number: "第2号" });
    const c = { ...data.contents[0], id: "c2", bill_id: "b2" };
    data.contents.push(c);
    const warnings = () =>
      inspectCouncil(data).warnings.filter((w) => w.includes("b2"));
    expect(warnings()).toContainEqual(expect.stringContaining("要約が同じ"));
    c.duplicate_review = {
      other_bill_id: "b1",
      summary: c.summary,
      reason: "個別の確認理由",
      source_url: record_url,
    };
    expect(warnings()).toEqual([]);
    expect(JSON.stringify(adapt(data, "2026-01-01"))).not.toContain(
      "個別の確認理由"
    );
    c.content = "";
    expect(warnings()).toContainEqual(expect.stringContaining("解説本文なし"));
    c.summary += "変更";
    expect(warnings()).toContainEqual(expect.stringContaining("確認記録"));
  });
});
