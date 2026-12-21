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
import { useEffect, useRef, useState } from "react";
import { Button } from "../src/components/ui/button";
import type { Council } from "./data";
import { type SectionLinks, SectionNav } from "./section-nav";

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
function Line({
  m,
  i,
  active,
  committee,
}: {
  committee: boolean;
  m: Message;
  i: number;
  active: boolean;
}) {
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
    <li {...props} className={m.side}>
      <div className="speech">
        <div className="by">
          {!committee && <b>{m.side === "q" ? "質問" : "答弁"}</b>}
          <strong>{m.who}</strong>
          {m.tm && <small>{m.tm}</small>}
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
  links,
}: {
  links?: SectionLinks;
  base: string;
  day: Day;
  days: Omit<Day, "chat" | "video">[];
}) {
  const [query, setQuery] = useState("");
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 841px)");
    const sync = () => {
      if (panel.current) panel.current.open = desktop.matches;
    };
    sync();
    desktop.addEventListener("change", sync);
    return () => desktop.removeEventListener("change", sync);
  }, []);
  const [pos, setPos] = useState(-1);
  const dates = Array.from(new Set(days.map((d) => d.date)));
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
    <section className="lp flash reader" aria-label="議会速報">
      {links && <SectionNav view="flash" links={links} />}
      <div className="flash-head">
        <a href={base + "/"}>議会トップ</a>　/　議会速報
        <h1>
          <MessagesSquare aria-hidden />
          議会速報
        </h1>
        <p>公式録画からの発言要旨</p>
      </div>
      <div className="feature-columns">
        <div className="meetings">
          <details ref={panel} className="meeting-picker">
            <summary>
              会議を選ぶ　{day.date}　{day.title}
            </summary>
            {dates.map((date) => (
              <details key={date} open={date === day.date}>
                <summary>{date.replaceAll("-", "/")}</summary>
                {days
                  .filter((d) => d.date === date)
                  .map((d) => (
                    <a
                      key={d.id}
                      aria-current={d.id === day.id ? "page" : undefined}
                      href={base + "/flash/" + d.id + "/"}
                    >
                      {d.title}
                    </a>
                  ))}
              </details>
            ))}
          </details>
        </div>
        <div className="flash-main">
          <div className="feature-panel meeting">
            <time dateTime={day.date}>{day.date.replaceAll("-", "/")}</time>
            <h2>{day.title}</h2>
            <span>{count}発言</span>
            <a href={day.video} target="_blank" rel="noopener noreferrer">
              <Video size={18} />
              公式録画を見る
            </a>
          </div>
          <p className="warning">
            録画をもとにAIがまとめた発言要旨です。公式会議録とは異なり、名前や内容に誤りが含まれる場合があります。時刻は録画開始からの目安です。
          </p>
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
                committee={day.title.includes("委員会")}
              />
            ))}
          </ol>
        </div>
      </div>
      <a className="return" href={base + "/"}>
        議会トップへ戻る
      </a>
    </section>
  );
}
