import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { adapt } from "./adapter";
import { loadCouncil } from "./input";
import { inspectCouncil } from "./quality";

export function report(title: string, lines: string[]) {
  // IDs in quality warnings are validated segments. Keep untrusted diagnostics out of workflow commands.
  console.log(`[Lite] ${title}`);
  for (const line of lines) console.log(`[Lite] ${line}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        `### ${title}`,
        "",
        ...lines.slice(0, 100).map((line) => `- ${line}`),
        ...(lines.length > 100 ? ["- 残りは実行ログを参照してください。"] : []),
        "",
        "",
      ].join("\n")
    );
  }
}

export function validateInput() {
  try {
    const input = process.env.GIKAI_JSON;
    if (!input)
      throw new Error(
        "GIKAI_JSON にファイルまたはディレクトリを指定してください"
      );
    const inputPath = resolve("..", input);
    const data = loadCouncil(inputPath);
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const model = adapt(data, today);
    const { warnings, sources } = inspectCouncil(data);
    report(`Lite 品質チェック・警告 ${warnings.length}件`, [
      `公開対象　${data.sessions.length}会期、議案・報告 ${data.bills.length}件、質問 ${data.questions.length}件、委員会 ${data.meetings.length}件`,
      ...warnings,
    ]);
    return { data, model, sources, inputPath };
  } catch (e) {
    report("Lite 入力エラー", [
      "処理を停止しました。実行ログでファイル名とエラー内容を確認してください。",
    ]);
    const message = e instanceof Error ? e.message : String(e);
    throw new Error(message.replace(/[\r\n]+/g, " | "));
  }
}
