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
  it("質問と答弁の話者を区別し、指定された数値だけを要約に添える", () => {
    const topic = {
      ...q.topics[0],
      answerer_role: "担当部長",
      answerer_name: "山田 花子",
      answer_summary: "当日の参加者は約120人です。",
    };
    const render = (t: typeof topic) =>
      renderToStaticMarkup(<Answers q={{ ...q, topics: [t] }} />);
    expect(render(topic)).not.toContain("answer-figure");
    const html = render({
      ...topic,
      answer_highlight: { value: "約120人", caption: "当日の参加者数" },
    });
    expect(html).toContain(q.questioner_name);
    expect(html).toContain("担当部長　山田 花子");
    expect(html).toContain(topic.answer_summary);
    expect(html).toContain("<strong>約120人</strong>当日の参加者数");
  });
  it.each([
    "約500人",
    "20人",
    "120人",
    "約12",
    "当日",
  ])("不正な数値の強調「%s」を拒否する", (value) => {
    const input = structuredClone(example);
    Object.assign(input.general_questions[0].topics[0], {
      answer_summary: "当日の参加者は約120人です。",
      answer_highlight: { value, caption: "当日の参加者数" },
    });
    expect(() => readCouncil(input)).toThrow(/強調する数値/);
  });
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
