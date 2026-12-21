"use client";
import { Search } from "lucide-react";
import { useState } from "react";

export type Entry = {
  href: string;
  title: string;
  meta: string;
  group: string;
  date?: string;
  text?: string;
  keywords?: string;
  type?: string;
  links?: { href: string; title: string }[];
  source?: string | null;
};
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/\s/g, "")
    .replaceAll("﨑", "崎")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .toLowerCase();

export function EntryRow({ item }: { item: Entry }) {
  return (
    <div className="entry">
      <a href={item.href}>
        <small>{item.meta}</small>
        <h3>
          {item.title} <span aria-hidden="true">→</span>
        </h3>
        {item.text && <p>{item.text}</p>}
      </a>
      {item.links?.map((l) => (
        <a key={l.href} className="subject" href={l.href}>
          {l.title} →
        </a>
      ))}
      {item.source && (
        <a href={item.source} className="subject">
          公式資料 ↗
        </a>
      )}
    </div>
  );
}

export function DirectoryList({
  items,
  mode,
}: {
  items: Entry[];
  mode: "people" | "sessions" | "history" | "activity";
}) {
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const activity = mode === "activity",
    people = mode === "people";
  const label = people ? "会派" : activity ? "活動の種類" : "開催年";
  const hint = people
    ? "氏名・ふりがな・会派・委員会"
    : mode === "sessions"
      ? "会期名"
      : "開催日・議案名・議題";
  const groups = [...new Set(items.map((item) => item.group))];
  const rows = items.filter(
    (i) =>
      (!group || i.group === group) &&
      (!type || type === i.type) &&
      normalize([i.title, i.meta, i.text, i.keywords].join(" ")).includes(
        normalize(query)
      )
  );
  const filters = (
    <div className="dir-options" role="group" aria-label={label}>
      {["", ...groups].map((g) => (
        <button
          key={g}
          type="button"
          aria-pressed={group === g}
          onClick={() => setGroup(group === g ? "" : g)}
        >
          {g || "すべて"}
        </button>
      ))}
    </div>
  );
  return (
    <div className={activity ? "activity" : "columns directory-grid"}>
      {!activity && (
        <aside>
          <h2>{label}</h2>
          {filters}
        </aside>
      )}
      <section>
        {activity ? (
          <>
            <h2>議会での活動履歴</h2>
            {filters}
            <small>
              掲載資料で本人と確認できた記録です。速報は別掲し、質問回数には含めません。
            </small>
          </>
        ) : (
          <label className="dir-search">
            <Search aria-hidden="true" size={20} />
            <input
              aria-label={hint}
              placeholder={hint}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
        {mode === "sessions" && (
          <div className="dir-options">
            {["", "定例会", "臨時会"].map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={type === t}
                onClick={() => setType(t)}
              >
                {t || "全種別"}
              </button>
            ))}
          </div>
        )}
        {items.length ? (
          <div className="line dir-count">
            <span role="status">
              {people ? "掲載議員" : activity ? "掲載記録" : "全"}{" "}
              {items.length}
              {people ? "人" : "件"}中　{rows.length}
              {people ? "人" : "件"}を表示
            </span>
            {(group || query || type) && (
              <button
                type="button"
                onClick={() => {
                  setGroup("");
                  setQuery("");
                  setType("");
                }}
              >
                条件をクリア
              </button>
            )}
          </div>
        ) : (
          <p>確認済みの記録はまだ掲載されていません。</p>
        )}
        {!!items.length && !rows.length && <p>条件に合う記録はありません。</p>}
        <div className={people ? "roster" : "records"}>
          {rows.map((item) =>
            people ? (
              <a key={item.href} className="person" href={item.href}>
                <span aria-hidden="true">{Array.from(item.title)[0]}</span>
                <div>
                  <small>{item.meta}</small>
                  <h3>{item.title}</h3>
                  <b>活動を見る →</b>
                </div>
              </a>
            ) : (
              <EntryRow key={item.href} item={item} />
            )
          )}
        </div>
      </section>
    </div>
  );
}
