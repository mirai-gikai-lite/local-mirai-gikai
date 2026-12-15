"use client";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  MessagesSquare,
  Search,
  Video,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../src/components/ui/button";
import type { Council } from "./data";

type Day = Council["flash"][number];
type Message = Day["chat"][number];
function norm(s: string) {
  return s.normalize("NFKC").toLowerCase().trim();
}
export function hits(chat: Message[], query: string) {
  const key = norm(query);
  return key
    ? chat.flatMap((m, i) =>
        norm((m.side === "sys" ? "" : m.who + " ") + m.text).includes(key)
          ? [i]
          : []
      )
    : [];
}
function jump(i: number) {
  document.getElementById("msg-" + i)?.scrollIntoView({ block: "center" });
}
function speakerColor(name: string) {
  return Array.from(name).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 5;
}
function Line({ m, i, active }: { m: Message; i: number; active: boolean }) {
  const props = { id: "msg-" + i, "data-hit": active };
  if (m.side === "sys")
    return (
      <li {...props} className="notice">
        <span>
          {m.tm && <small>{m.tm}　</small>}
          {m.text}
        </span>
      </li>
    );
  return (
    <li {...props} className={m.side} data-tone={speakerColor(m.who)}>
      <span className="avatar" aria-hidden>
        {m.who.slice(0, 2)}
      </span>
      <div className="speech">
        <div className="by">
          <strong>{m.who}</strong>
          <small>{m.tm}</small>
        </div>
        <p>{m.text}</p>
      </div>
    </li>
  );
}
export function Flash({
  base,
  day,
  days,
}: {
  base: string;
  day: Day;
  days: Omit<Day, "chat" | "video">[];
}) {
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState(-1);
  const matches = hits(day.chat, query);
  const steps = day.chat.flatMap((m, i) =>
    m.side === "sys" ? [{ i, text: m.text }] : []
  );
  const count = day.chat.length - steps.length;
  function move(by: number) {
    if (!matches.length) return;
    const next =
      pos < 0
        ? by < 0
          ? matches.length - 1
          : 0
        : (pos + by + matches.length) % matches.length;
    setPos(next);
    jump(matches[next]);
  }
  return (
    <section className="lp flash" aria-label="議会速報">
      <div className="flash-head">
        <a href={base + "/"}>議会トップ</a>　/　議会速報
        <h1>
          <MessagesSquare aria-hidden />
          議会速報
        </h1>
        <nav aria-label="会議を選ぶ">
          {days.map((d) => (
            <a
              key={d.id}
              aria-current={d.id === day.id ? "page" : undefined}
              href={base + "/flash/" + d.id + "/"}
            >
              <small>{d.date.replaceAll("-", "/")}</small>
              {d.title}
            </a>
          ))}
        </nav>
        <div className="meeting">
          <h2>{day.title}</h2>
          <span>{count}発言</span>
          <a href={day.video} target="_blank" rel="noopener noreferrer">
            <Video size={18} />
            公式録画を見る
          </a>
        </div>
        <p>
          録画をもとにAIがまとめた発言要旨です。公式会議録とは異なり、名前や内容に誤りが含まれる場合があります。時刻は録画開始からの目安です。
        </p>
      </div>
      <div className="tools">
        <select
          aria-label="議題・進行から移動"
          value=""
          onChange={(e) => {
            if (e.target.value) jump(Number(e.target.value));
          }}
        >
          <option value="">議題・進行から移動</option>
          {steps.map(({ i, text }) => (
            <option key={i} value={i}>
              {text}
            </option>
          ))}
        </select>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            move(1);
          }}
        >
          <Search size={17} aria-hidden />
          <input
            aria-label="この会議の発言を検索"
            type="search"
            placeholder="発言者・キーワード"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPos(-1);
            }}
          />
          <small aria-live="polite">
            {query.trim() &&
              (pos < 0
                ? `${matches.length}件`
                : `${pos + 1}/${matches.length}`)}
          </small>
          {[-1, 1].map((n) => (
            <Button
              type="button"
              variant="ghost"
              key={n}
              disabled={!matches.length}
              aria-label={n < 0 ? "前の一致" : "次の一致"}
              onClick={() => move(n)}
            >
              {n < 0 ? <ChevronUp /> : <ChevronDown />}
            </Button>
          ))}
        </form>
        <div className="edges">
          <a href="#msg-0" aria-label="先頭へ">
            <ArrowUp />
          </a>
          <a href={"#msg-" + (day.chat.length - 1)} aria-label="末尾へ">
            <ArrowDown />
          </a>
        </div>
      </div>
      <ol aria-label="発言順のやり取り">
        {day.chat.map((m, i) => (
          <Line
            // biome-ignore lint/suspicious/noArrayIndexKey: 会議単位の固定された発言番号をページ内リンクと共用する
            key={i}
            i={i}
            m={m}
            active={i === matches[pos]}
          />
        ))}
      </ol>
      <a className="return" href={base + "/"}>
        議会トップへ戻る
      </a>
    </section>
  );
}
