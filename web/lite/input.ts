import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { dataset, readCouncil } from "./data";

function atFile<T>(file: string, read: () => T): T {
  try {
    return read();
  } catch (e) {
    const message = e instanceof z.ZodError ? z.prettifyError(e) : String(e);
    throw new Error(`${file}: ${message}`);
  }
}

function json(file: string): unknown {
  if (!lstatSync(file).isFile())
    throw new Error("通常のJSONファイルを指定してください");
  return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

const sessionSchema = dataset
  .omit({
    budgets: true,
    themes: true,
    flash: true,
    site: true,
    factions: true,
    council_members: true,
    council_sessions: true,
  })
  .extend({ session: dataset.shape.council_sessions.element })
  .strict();

function readDirectory(root: string) {
  const load = <T>(name: string, schema: z.ZodType<T>) =>
    atFile(name, () => schema.parse(json(join(root, name))));
  const shared = {
    site: load("site.json", dataset.shape.site),
    council_members: load("members.json", dataset.shape.council_members),
    factions: load("factions.json", dataset.shape.factions),
  };
  const folder = join(root, "sessions");
  if (!lstatSync(folder).isDirectory())
    throw new Error("sessions はディレクトリを指定してください");
  const names = readdirSync(folder).sort();
  if (!names.length && !shared.site.preparing)
    throw new Error("sessions に会期ファイルがありません");
  const parts = names
    .map((name) =>
      atFile(join("sessions", name), () => {
        if (!/^[a-zA-Z0-9_-]+\.json$/.test(name))
          throw new Error(
            "会期ファイル名は英数字・ハイフン・アンダースコアと .json を使ってください"
          );
        const { session, ...tables } = sessionSchema.parse(
          json(join(folder, name))
        );
        // Resolve references locally first, including drafts. A sibling file must never satisfy a missing ID.
        const part = { ...tables, council_sessions: [session] };
        readCouncil({ ...shared, ...part });
        return part;
      })
    )
    .sort((a, b) =>
      b.council_sessions[0].start_date.localeCompare(
        a.council_sessions[0].start_date
      )
    );
  const files = readdirSync(root);
  return readCouncil({
    budgets: files.includes("budgets.json")
      ? load("budgets.json", dataset.shape.budgets)
      : [],
    flash: files.includes("flash.json")
      ? load("flash.json", dataset.shape.flash)
      : [],
    themes: files.includes("themes.json")
      ? load("themes.json", dataset.shape.themes)
      : [],
    ...shared,
    council_sessions: parts.flatMap((p) => p.council_sessions),
    bills: parts.flatMap((p) => p.bills),
    bill_contents: parts.flatMap((p) => p.bill_contents),
    faction_stances: parts.flatMap((p) => p.faction_stances),
    bill_member_stances: parts.flatMap((p) => p.bill_member_stances),
    general_questions: parts.flatMap((p) => p.general_questions),
    committee_meetings: parts.flatMap((p) => p.committee_meetings),
    committee_meeting_topics: parts.flatMap((p) => p.committee_meeting_topics),
  });
}

export function loadCouncil(path: string) {
  return atFile(path, () =>
    lstatSync(path).isDirectory()
      ? readDirectory(path)
      : readCouncil(json(path))
  );
}
