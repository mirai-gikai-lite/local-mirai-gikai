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
