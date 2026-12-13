import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readCouncil } from "./data";
import { renderPage } from "./page";

const path = process.env.GIKAI_JSON;
if (!path)
  throw new Error(
    "GIKAI_JSON に入力ファイルを指定してください（例: web/lite/example.json）。"
  );
const input = resolve(process.cwd(), "..", path);
const html = renderPage(readCouncil(JSON.parse(readFileSync(input, "utf8"))));
mkdirSync("out-json", { recursive: true });
copyFileSync("lite/style.css", "out-json/style.css");
writeFileSync("out-json/index.html", html);
console.log("Generated web/out-json/index.html");
