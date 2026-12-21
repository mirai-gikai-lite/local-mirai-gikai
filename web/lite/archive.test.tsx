import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { adapt } from "./adapter";
import { Answers, QuestionList } from "./archive-controls";
import { relatedBill, reviewResult } from "./archive-links";
import { readCouncil } from "./data";
import example from "./example.json";
import { buildPortal } from "./portal";

describe("Lite会期の質問", () => {
  const model = adapt(readCouncil(example), "2026-12-09");
  const q = model.questions[0];
  it("同じタイトルでも元の順で別のテーマへ移動できる", () => {
    const html = renderToStaticMarkup(
      <QuestionList
        base="/city"
        questions={[{ ...q, topics: [q.topics[0], q.topics[0]] }]}
      />
    );
    expect(html).toContain("/city/questions/" + q.id + "/#topic-1");
    expect(html).toContain("/city/questions/" + q.id + "/#topic-2");
    expect(html).toContain("1人 ・ 2テーマ");
  });
  it("取り下げは答弁と区別して記録を残す", () => {
    const html = renderToStaticMarkup(
      <Answers
        q={{
          ...q,
          topics: [
            {
              ...q.topics[0],
              outcome: "withdrawn",
              answer_summary: "",
              record_url: "https://example.org/record",
            },
          ],
        }}
      />
    );
    expect(html).toContain("取り下げ");
    expect(html).toContain("https://example.org/record");
    expect(html).not.toContain("答弁");
  });
  it("テーマが未登録でも質問概要をたどれる", () => {
    const html = renderToStaticMarkup(
      <QuestionList base="" questions={[{ ...q, topics: [] }]} />
    );
    expect(html).toContain("質問の概要");
    expect(html).toContain("1人 ・ 0テーマ");
  });
});

describe("委員会の審査記録", () => {
  it("審査結果が明記された場合のみ分類する", () => {
    expect(reviewResult("審査結果: 認定（委員会会議録）")).toBe("認定");
    expect(reviewResult(null)).toBe("その他の議題");
    expect(reviewResult("本会議で可決")).toBe("その他の議題");
  });
  it("番号と名称が一致する議案が1件のときだけリンクする", () => {
    const data = readCouncil(example);
    const [bill] = buildPortal(
      data,
      adapt(data, "2026-12-09"),
      "",
      "normal",
      false,
      "",
      false
    ).bills;
    const item = { ...bill, number: "議案第1号" };
    const title = "第１号議案 " + item.name;
    expect(relatedBill(title, [item])).toBe(item);
    expect(relatedBill(title, [item, item])).toBeUndefined();
    expect(relatedBill("第1号議案 別の議案", [item])).toBeUndefined();
  });
});
