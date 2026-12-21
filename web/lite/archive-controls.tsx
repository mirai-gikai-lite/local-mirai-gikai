"use client";
import { CalendarDays, ChevronDown, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../src/components/ui/button";
import { outcomeLabels } from "../src/features/general-questions/shared/types";
import { assignCategory } from "../src/features/general-questions/shared/utils/build-topic-groups";
import type { PublicData } from "./adapter";
import { type Card, category, searchCards } from "./portal-utils";

type Question = PublicData["questions"][number];
type Choice = { name: string; start: string; slug: string };
export function Picker({
  choices,
  current,
  base,
}: {
  choices: Choice[];
  current: Choice;
  base: string;
}) {
  const [year, setYear] = useState(current.start.slice(0, 4));
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        variant="ghost"
        type="button"
        className="pick"
        onClick={() => dialog.current?.showModal()}
      >
        <CalendarDays size={17} />
        会期を選ぶ
        <ChevronDown size={15} />
      </Button>
      <dialog ref={dialog} aria-label="会期を選ぶ">
        <div className="line">
          <b>会期を選ぶ</b>
          <Button
            variant="ghost"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            閉じる ×
          </Button>
        </div>
        <select
          aria-label="開催年"
          value={year}
          onChange={(e) => setYear(e.target.value)}
        >
          {Array.from(new Set(choices.map((s) => s.start.slice(0, 4)))).map(
            (y) => (
              <option key={y} value={y}>
                {y}年（
                {new Intl.DateTimeFormat("ja-JP-u-ca-japanese", {
                  year: "numeric",
                }).format(new Date(y + "-12-31"))}
                ）
              </option>
            )
          )}
        </select>
        {choices
          .filter((s) => s.start.startsWith(year))
          .map((s) => (
            <a
              className="row"
              key={s.slug}
              aria-current={s.slug === current.slug ? "page" : undefined}
              href={base + "/sessions/" + s.slug + "/"}
            >
              {s.name} {s.slug === current.slug ? "・閲覧中" : "→"}
            </a>
          ))}
      </dialog>
    </>
  );
}

export function BillRow({ bill: b, base }: { bill: Card; base: string }) {
  return (
    <a className="row story" href={base + "/bills/" + b.id + "/"}>
      <span className="meta">
        {b.number}　{category(b)} <strong>{b.label}</strong>
      </span>
      <h3>{b.title}</h3>
      {b.summary && <p className="excerpt">{b.summary}</p>}
    </a>
  );
}

function useFilters() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("すべて");
  const [people, setPeople] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get("q") ?? "");
    setFilter(params.get("category") || "すべて");
    setPeople(params.get("by") === "member");
  }, []);
  function update(q: string, f: string, p: boolean) {
    setQuery(q);
    setFilter(f);
    setPeople(p);
    const url = new URL(location.href);
    for (const [key, value] of [
      ["q", q],
      ["category", f === "すべて" ? "" : f],
      ["by", p ? "member" : ""],
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, "", url);
  }
  return { query, filter, people, update };
}
function Filters({
  state,
  labels,
  questions = false,
  count,
}: {
  state: ReturnType<typeof useFilters>;
  labels: string[];
  questions?: boolean;
  count: string;
}) {
  const { query, filter, people, update } = state;
  return (
    <div className="filters">
      {questions && (
        <div className="switcher">
          {["テーマ別", "議員別"].map((label, i) => (
            <Button
              variant="ghost"
              key={label}
              type="button"
              aria-pressed={people === !!i}
              onClick={() => update(query, filter, !!i)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      <label>
        <Search size={20} />
        <input
          type="search"
          aria-label={questions ? "質問を検索" : "議案・報告を検索"}
          value={query}
          placeholder={
            questions
              ? "テーマ・議員名・質問や答弁の概要を検索"
              : "議案番号・タイトル・概要を検索"
          }
          onChange={(e) => update(e.target.value, filter, people)}
        />
      </label>
      <div className="chips">
        {["すべて", ...new Set(labels)].map((l) => (
          <Button
            variant="ghost"
            type="button"
            key={l}
            aria-pressed={filter === l}
            onClick={() => update(query, l, people)}
          >
            {l}
          </Button>
        ))}
      </div>
      <div className="line">
        <b aria-live="polite">{count}</b>
        {(query || filter !== "すべて") && (
          <Button
            variant="ghost"
            type="button"
            onClick={() => update("", "すべて", people)}
          >
            絞り込みを解除
          </Button>
        )}
      </div>
    </div>
  );
}
export function BillList({ bills, base }: { bills: Card[]; base: string }) {
  const state = useFilters();
  const rows = searchCards(bills, undefined, state.query, state.filter);
  return (
    <>
      <Filters
        state={state}
        labels={bills.map(category)}
        count={
          rows.length ? rows.length + "件" : "該当する議案・報告はありません"
        }
      />
      <div className="paper">
        {rows.map((b) => (
          <BillRow key={b.id} base={base} bill={b} />
        ))}
      </div>
    </>
  );
}
export function topicRows(questions: Question[]) {
  return questions.flatMap((q) =>
    (q.topics.length ? q.topics : [null]).map((t, i) => ({
      q,
      t,
      i,
      label: t ? assignCategory(t.title).label : "その他",
    }))
  );
}
export function QuestionList({
  questions,
  base,
  preview = false,
}: {
  questions: Question[];
  base: string;
  preview?: boolean;
}) {
  const state = useFilters();
  const rows = topicRows(questions);
  const norm = (s: string) =>
    s.normalize("NFKC").toLowerCase().replace(/\s/g, "");
  const hits = preview
    ? rows.filter((r) => !r.t?.outcome).slice(0, 4)
    : rows.filter(
        ({ q, t, label }) =>
          (state.filter === "すべて" || state.filter === label) &&
          norm(
            [
              q.questioner_name,
              t ? "" : q.summary,
              t?.title,
              t?.question_summary,
              t?.answer_summary,
            ].join(" ")
          ).includes(norm(state.query))
      );
  const groups = new Map<string, typeof hits>();
  for (const hit of hits) {
    const name = hit.q.questioner_name;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)?.push(hit);
  }
  const link = ({ q, t, i }: (typeof rows)[number]) =>
    base + "/questions/" + q.id + "/" + (t ? "#topic-" + (i + 1) : "");
  return (
    <>
      {!preview && (
        <Filters
          questions
          state={state}
          labels={rows.map((r) => r.label)}
          count={
            hits.length
              ? groups.size +
                "人 ・ " +
                hits.filter((r) => r.t).length +
                "テーマ"
              : "該当する質問はありません"
          }
        />
      )}
      <div className="tiles">
        {!preview && state.people
          ? Array.from(groups, ([name, items]) => (
              <section key={name}>
                <h3>
                  {name}　{items.filter((r) => r.t).length}テーマ
                </h3>
                {items.map((r) => (
                  <a className="row" key={link(r)} href={link(r)}>
                    {r.t?.title ?? "質問の概要"} →
                  </a>
                ))}
              </section>
            ))
          : hits.map((r) => (
              <a className="story" key={link(r)} href={link(r)}>
                <span className="meta">
                  {r.label}　
                  {r.q.question_type === "representative"
                    ? "代表質問"
                    : "一般質問"}
                </span>
                <h3>{r.t?.title ?? "質問の概要"}</h3>
                <p className="excerpt">
                  {r.t?.outcome
                    ? outcomeLabels[r.t.outcome]
                    : r.t?.answer_summary ||
                      r.t?.question_summary ||
                      r.q.summary}
                </p>
                <b>{r.q.questioner_name}　→</b>
              </a>
            ))}
      </div>
    </>
  );
}
export function Answers({ q }: { q: Question }) {
  const [index, setIndex] = useState(0);
  const article = useRef<HTMLElement>(null);
  useEffect(() => {
    const sync = () => {
      const i = Number(/^#topic-(\d+)$/.exec(location.hash)?.[1]) - 1;
      setIndex(q.topics[i] ? i : 0);
      if (q.topics[i]) article.current?.scrollIntoView();
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [q]);
  const t = q.topics[index];
  if (!t) return <p>質問テーマの掲載はありません。</p>;
  const href = (i: number) => "#topic-" + (i + 1);
  return (
    <div className="columns answers">
      <aside>
        <h2>質問テーマ</h2>
        <select
          aria-label="質問テーマ"
          value={index}
          onChange={(e) => {
            location.hash = href(Number(e.target.value));
          }}
        >
          {q.topics.map((topic, i) => (
            <option key={href(i)} value={i}>
              {i + 1}　{topic.title}
            </option>
          ))}
        </select>
        <nav>
          {q.topics.map((topic, i) => (
            <a
              className="row"
              key={href(i)}
              aria-current={index === i ? "location" : undefined}
              href={href(i)}
            >
              {i + 1}　{topic.title}
            </a>
          ))}
        </nav>
      </aside>
      <article
        ref={article}
        id={"topic-" + (index + 1)}
        className="paper"
        aria-live="polite"
      >
        <span className="meta">
          {index + 1} / {q.topics.length}　{assignCategory(t.title).label}
        </span>
        <h2>{t.title}</h2>
        <small>
          テーマごとの要約です。発言の全文は公式資料をご確認ください。
        </small>
        <section className="quote">
          <h3>
            <span>{t.outcome ? outcomeLabels[t.outcome] : "質問"}</span>
            {q.questioner_name}
          </h3>
          <div className="bubble">
            <p>{t.question_summary || "概要の掲載はありません。"}</p>
          </div>
        </section>
        {!t.outcome && (
          <section className="quote reply">
            <h3>
              <span>答弁</span>
              {[t.answerer_role, t.answerer_name].filter(Boolean).join("　")}
            </h3>
            <div className="bubble">
              <p>{t.answer_summary || "答弁の掲載はありません。"}</p>
              {t.answer_highlight && (
                <div className="answer-figure">
                  <strong>{t.answer_highlight.value}</strong>
                  {t.answer_highlight.caption}
                </div>
              )}
            </div>
          </section>
        )}
        {t.record_url && (
          <a className="source" href={t.record_url}>
            このテーマの会議録 ↗
          </a>
        )}
        {q.source_url && (
          <a className="source" href={q.source_url}>
            質問の原資料 ↗
          </a>
        )}
        <div className="line">
          {index > 0 ? <a href={href(index - 1)}>← 前の質問</a> : <span />}
          {index + 1 < q.topics.length && (
            <a href={href(index + 1)}>次の質問 →</a>
          )}
        </div>
      </article>
    </div>
  );
}
