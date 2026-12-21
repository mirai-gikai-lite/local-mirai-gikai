import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { readCouncil } from "./data";
import example from "./example.json";
import { Flash, hits } from "./flash";

const day = {
  id: "meeting",
  title: "委員会",
  date: "2026-12-02",
  sessionId: "s1",
  video: "https://example.org/video",
  chat: [
    { side: "sys", text: "第１号議案" },
    { side: "q", who: "田中委員", text: "件数は？", tm: "録画0:01頃" },
    { side: "a", who: "部長", text: "３件です。" },
  ],
};
const input = { ...example, site: { ...example.site, home: {} } };
it("録画の発言者と本文を検索し、進行、質問、答弁の順を保つ", () => {
  const { flash } = readCouncil({ ...input, flash: [day] });
  const current = flash[0];
  expect(hits(current.chat, "田中")).toEqual([1]);
  expect(hits(current.chat, "3件")).toEqual([2]);
  expect(hits(current.chat, "1号")).toEqual([0]);
  expect(hits(current.chat, " ")).toEqual([]);
  const html = renderToStaticMarkup(
    <Flash day={current} days={flash} base="/city" />
  );
  expect(html).toMatch(
    /第１号議案.*田中委員.*録画0:01頃.*件数は？.*部長.*３件です。/
  );
  expect(html).toContain("/city/flash/meeting/");
  expect(html).toContain(day.video);
  expect(html).toContain("公式会議録");
  expect(html).toContain("2発言");
  expect(html).not.toContain("<small></small>");
  expect(html).not.toContain(">答弁<");
  expect(html).toContain('id="msg-2"');
});
it("同じ話者の連続発言も個別の吹き出しとリンク先を保つ", () => {
  const { flash } = readCouncil({
    ...input,
    flash: [
      {
        ...day,
        title: "一般質問",
        chat: [
          day.chat[1],
          { ...day.chat[1], text: "内訳は？", tm: "録画0:03頃" },
          day.chat[2],
        ],
      },
    ],
  });
  const html = renderToStaticMarkup(
    <Flash day={flash[0]} days={flash} base="/city" />
  );
  expect(html.match(/class="speech"/g)).toHaveLength(3);
  expect(html).toMatch(
    /id="msg-0".*録画0:01頃.*件数は？.*id="msg-1".*録画0:03頃.*内訳は？.*id="msg-2".*３件です。/
  );
  expect(hits(flash[0].chat, "田中")).toEqual([0, 1]);
});
it("同日の会議をまとめ、質問と答弁は発言ごとに表示する", () => {
  const { flash } = readCouncil({
    ...input,
    flash: [
      { ...day, title: "一般質問" },
      { ...day, id: "other" },
    ],
  });
  const html = renderToStaticMarkup(
    <Flash day={flash[0]} days={flash} base="/city" />
  );
  expect(html).toContain("/city/flash/other/");
  expect(html.match(/<summary>2026\/12\/02<\/summary>/g)).toHaveLength(1);
  expect(html).toContain(">質問<");
  expect(html).toContain(">答弁<");
});
it("速報なしの従来データも使え、会期違い・不正なリンク・発言のない速報は拒否する", () => {
  expect(readCouncil(example).flash).toEqual([]);
  for (const patch of [
    { date: "2026-12-30" },
    { sessionId: "missing" },
    { video: "javascript:bad" },
    { chat: [day.chat[0]] },
    { chat: [{ side: "q", text: "名前なし" }] },
  ]) {
    expect(() =>
      readCouncil({ ...input, flash: [{ ...day, ...patch }] })
    ).toThrow();
  }
});
