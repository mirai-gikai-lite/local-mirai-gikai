import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readCouncil } from "./data";
import example from "./example.json";
import { loadCouncil } from "./input";
import { checkLinks } from "./links";
import { latestFlash } from "./portal-utils";
import { inspectCouncil } from "./quality";

const { site, council_members, factions, council_sessions, ...tables } =
  example;
const part = { session: council_sessions[0], ...tables };
let root: string;
function save(name: string, value: unknown) {
  writeFileSync(join(root, name), JSON.stringify(value));
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lite-"));
  mkdirSync(join(root, "sessions"));
  save("site.json", site);
  save("members.json", council_members);
  save("factions.json", factions);
  save("sessions/12.json", part);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("会期別入力", () => {
  it("分割した速報は日付順で、対象会期の速報がなければ別会期に誘導しない", () => {
    save("site.json", { ...site, home: {} });
    const day = {
      sessionId: "s1",
      title: "委員会",
      video: "https://example.org/video",
      chat: [{ side: "q", who: "委員", text: "質問" }],
    };
    save("flash.json", [
      { ...day, id: "early", date: "2026-12-02" },
      { ...day, id: "late", date: "2026-12-05" },
    ]);
    const { flash } = loadCouncil(root);
    expect(latestFlash(flash)?.id).toBe("late");
    expect(latestFlash(flash, "s1")?.id).toBe("late");
    expect(latestFlash(flash, "other")).toBeUndefined();
  });
  it("予算だけを追加した場合はテーマを表示しない", () => {
    save("budgets.json", [{ year: 2026, total: 5, expenses: { 教育費: 5 } }]);
    const data = loadCouncil(root);
    expect(data.budgets).toHaveLength(1);
    expect(data.themes).toEqual([]);
  });
  it("任意ファイルは独立して追加でき、空の配列は省略時と同じ", () => {
    const before = loadCouncil(root);
    save("budgets.json", []);
    save("themes.json", []);
    save("flash.json", []);
    expect(loadCouncil(root)).toEqual(before);
    save("themes.json", [
      { id: "test", name: "教育", steps: [{ sessionId: "s1", text: "給食" }] },
    ]);
    expect(loadCouncil(root).themes).toHaveLength(1);
    save("budgets.json", [{ year: 2026, total: 5, expenses: { 教育費: 5 } }]);
    expect(loadCouncil(root).budgets).toHaveLength(1);
  });
  it("単一ファイルと同じ名簿・議案・質問・委員会・賛否を返す", () => {
    const extra = {
      bill_member_stances: [
        { id: "v", bill_id: "b1", member_id: "m1", stance: "for" },
      ],
      faction_stances: [
        { id: "v2", bill_id: "b1", faction_id: "f1", type: "against" },
      ],
      committee_meeting_topics: [
        { id: "t", meeting_id: "a1", title: "審査", topic_order: 1 },
      ],
    };
    save("sessions/12.json", { ...part, ...extra });
    const single = join(root, "single.json");
    save("single.json", { ...example, ...extra });
    expect(loadCouncil(root)).toEqual(loadCouncil(single));
  });
  const earlier = {
    session: {
      ...part.session,
      id: "s0",
      start_date: "2026-09-01",
      end_date: "2026-09-30",
    },
  };
  it("開会日順で2会期の議案と質問を保持する", () => {
    save("sessions/09.json", {
      ...earlier,
      bills: [{ ...part.bills[0], id: "b0", council_session_id: "s0" }],
      general_questions: [
        { ...part.general_questions[0], id: "q0", council_session_id: "s0" },
      ],
    });
    const data = loadCouncil(root);
    expect(data.sessions.map((s) => s.id)).toEqual(["s1", "s0"]);
    expect(data.bills.map((b) => b.id)).toEqual(["b1", "b0"]);
    expect(data.questions.map((q) => q.id)).toEqual(["q1", "q0"]);
    expect(inspectCouncil(data).warnings.join(" ")).not.toMatch(/議案番号/);
  });
  it("隣の会期の議案は参照できない", () => {
    save("sessions/09.json", {
      ...earlier,
      bill_contents: [{ ...part.bill_contents[0], id: "x" }],
    });
    expect(() => loadCouncil(root)).toThrow(/09.json.*bill_id.*b1/);
  });
  it("会期をまたぐID重複も拒否する", () => {
    save("sessions/09.json", {
      ...earlier,
      bills: [{ ...part.bills[0], council_session_id: "s0" }],
    });
    expect(() => loadCouncil(root)).toThrow(/重複ID b1/);
  });
  it("閉会日が開会日より早ければ停止する", () => {
    save("sessions/12.json", {
      session: { ...part.session, end_date: "2026-01-01" },
    });
    expect(() => loadCouncil(root)).toThrow(/12.json.*閉会日/);
  });
  it("壊れたJSONの場所を示す", () => {
    writeFileSync(join(root, "sessions/09.json"), "{");
    expect(() => loadCouncil(root)).toThrow(/09.json/);
  });
});

describe("公開データの品質", () => {
  it("確認中に全体期限に達したURLは接続失敗に含めない", async () => {
    const controller = new AbortController();
    const result = await checkLinks(
      new Map([["https://example.org", "q"]]),
      ["https://example.org"],
      async () => {
        controller.abort();
        throw new Error("timeout");
      },
      controller.signal
    );
    expect(result.checked).toBe(0);
    expect(result.warnings).toEqual(["時間上限のため1件は未確認です"]);
  });
  it("期限を過ぎた場合は未確認件数を返す", async () => {
    const result = await checkLinks(
      new Map([["https://example.org", "q"]]),
      ["https://example.org"],
      fetch,
      AbortSignal.abort()
    );
    expect(result.checked).toBe(0);
    expect(result.warnings).toEqual(["時間上限のため1件は未確認です"]);
  });
  it("指定先のみHEADで確認し、転送を追わず通信失敗も警告にする", async () => {
    const sources = new Map([
      ["https://example.org/a", "a"],
      ["https://outside.invalid/a", "b"],
      ["https://example.org/c", "c"],
    ]);
    const calls: string[] = [];
    const result = await checkLinks(
      sources,
      ["https://example.org"],
      async (url, init) => {
        calls.push([url, init?.method, init?.redirect].join(" "));
        if (calls.length === 2) throw new Error("timeout");
        return new Response(null, { status: 302 });
      }
    );
    expect(calls).toEqual([
      "https://example.org/a HEAD manual",
      "https://example.org/c HEAD manual",
    ]);
    expect(result.skipped).toBe(1);
    expect(result.warnings).toHaveLength(2);
  });
  it("同じ会期の番号・要約の重複、空欄、原典不足を警告する", () => {
    const { warnings } = inspectCouncil(
      readCouncil({
        ...example,
        bills: [
          ...part.bills,
          { ...part.bills[0], id: "b2", bill_number: "第１号", pdf_url: null },
        ],
        bill_contents: [
          ...part.bill_contents,
          { ...part.bill_contents[0], id: "c3", bill_id: "b2", content: " " },
        ],
      })
    );
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/b2.*議案番号/),
        expect.stringMatching(/b2.*解説本文/),
        expect.stringMatching(/b2.*原典/),
        expect.stringMatching(/b2.*要約/),
      ])
    );
  });
  it("下書きは警告や原典確認の対象に含めない", () => {
    const { warnings, sources } = inspectCouncil(
      readCouncil({
        ...example,
        bills: [{ ...part.bills[0], publish_status: "draft" }],
        general_questions: [],
        committee_meetings: [],
      })
    );
    expect(warnings).toEqual([]);
    expect(sources.size).toBe(0);
  });
});
