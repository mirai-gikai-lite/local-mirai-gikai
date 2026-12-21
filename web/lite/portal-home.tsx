"use client";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumn,
  MessageCircle,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../src/components/ui/button";
import {
  Discover,
  Headlines,
  LeadStory,
  LocalStories,
  Years,
} from "./news-home";
import {
  type Card,
  category,
  days,
  latestFlash,
  type Period,
  type Portal,
  periodFor,
  searchCards,
} from "./portal-utils";
import { SectionNav } from "./section-nav";

type Overview = Pick<Portal, "config" | "sessions">;
const md = (date: string) =>
  Number(date.slice(5, 7)) + "/" + Number(date.slice(8));
const periodPath = (base: string, s: Period) =>
  base + "/sessions/" + s.slug + "/";
function Browse({
  config,
  sessions,
  current,
  view,
}: Overview & { current?: Period; view: string }) {
  const { base, budget, themes } = config;
  const years = Array.from(new Set(sessions.map((s) => s.start.slice(0, 4))));
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      for (const d of nav.current?.querySelectorAll("details[open]") ?? []) {
        if (e instanceof KeyboardEvent) d.querySelector("summary")?.focus();
        else if (e.target instanceof Node && d.contains(e.target)) continue;
        d.removeAttribute("open");
      }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <nav id="browse" ref={nav} aria-label="会期・予算・テーマから探す">
      <a href={base + "/"} aria-current={view === "home" ? "page" : undefined}>
        最新
      </a>
      {years.map((y) => (
        <details key={y} name="period-year">
          <summary
            aria-current={current?.start.startsWith(y) ? "page" : undefined}
          >
            {Number(y) > 2019 ? "令和" + (Number(y) - 2018) : y}年
          </summary>
          <div>
            {sessions
              .filter((s) => s.start.startsWith(y))
              .map((s) => (
                <a
                  key={s.id}
                  href={periodPath(base, s)}
                  aria-current={current === s ? "page" : undefined}
                >
                  {s.name.includes("臨時")
                    ? Number(s.start.slice(5, 7)) + "月 · "
                    : ""}
                  {s.name.replace(/^令和[0-9]+年/, "") || s.name}
                </a>
              ))}
          </div>
        </details>
      ))}
      {budget && (
        <a
          className="cross"
          href={base + "/budget/"}
          aria-current={view === "budget" ? "page" : undefined}
        >
          <ChartNoAxesColumn />
          予算の推移
        </a>
      )}
      {themes && (
        <a
          className="cross"
          href={base + "/themes/"}
          aria-current={view === "themes" ? "page" : undefined}
        >
          <SlidersHorizontal />
          テーマ別
        </a>
      )}
    </nav>
  );
}

function Progress({
  s,
  base,
  today,
}: {
  s: Period;
  base: string;
  today: string;
}) {
  const end = s.end ?? s.start;
  const remaining = days(today, end),
    total = days(s.start, end) + 1;
  const active = !!s.end && today >= s.start && remaining >= 0;

  return (
    <section className="session">
      <div>
        <b className="live">
          <i />
          {today < s.start
            ? "開会予定"
            : !s.end
              ? "閉会日未登録"
              : active
                ? "会期中"
                : "閉会"}
        </b>
        <h2>
          <a href={periodPath(base, s)}>{s.name}</a>
        </h2>
      </div>
      <div className="progress">
        <div>
          {s.start.slice(0, 4)}年{Number(s.start.slice(5, 7))}月
          {Number(s.start.slice(8))}日 開会
          {active && s.end && (
            <b>
              {remaining === 0 ? (
                "本日閉会予定"
              ) : (
                <>
                  閉会まであと <strong>{remaining}</strong> 日
                </>
              )}
            </b>
          )}
          {s.end &&
            Number(end.slice(5, 7)) +
              "月" +
              Number(end.slice(8)) +
              "日" +
              (remaining >= 0 ? " 閉会予定" : " 閉会")}
        </div>
        {s.end && (
          <progress
            value={Math.max(0, Math.min(total, total - remaining))}
            max={total}
            aria-label="会期の進捗"
          />
        )}
      </div>
      {s.bills > 0 && (
        <a href={periodPath(base, s) + "bills/"}>
          議案・報告
          <strong>{s.bills}</strong> 件 <ArrowRight />
        </a>
      )}
    </section>
  );
}

function BillCard({ b, base, name }: { b: Card; base: string; name?: string }) {
  const c = b.comparison;
  return (
    <a className="bill" href={base + "/bills/" + b.id + "/"}>
      <div className="meta">
        <b>{b.label}</b>
        {b.number}
        <span>{category(b)}</span>
        {name}
      </div>
      <h3>{b.title}</h3>
      {c && (
        <div className="compare">
          <span>{c.label}</span>
          <strong>{c.before}</strong>
          <ArrowRight />
          <strong>{c.after}</strong>
          <small>{c.badge}</small>
        </div>
      )}
      <p>{c?.note ?? b.summary}</p>
      <div className="detail">
        詳しく見る <ArrowRight />
      </div>
    </a>
  );
}
function Bills({
  bills,
  sessions,
  config,
  current,
}: Portal & { current: Period }) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("すべて"),
    [all, setAll] = useState(false),
    [limit, setLimit] = useState(12);
  // Rubyful reloads the page. Restore the filters once, in the same tab only.
  const storageKey = "lite:filters:" + config.base + ":" + current.id;
  useEffect(() => {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return;
    sessionStorage.removeItem(storageKey);
    const params = new URLSearchParams(saved);
    setQuery(params.get("query") ?? "");
    setFilter(params.get("filter") ?? "すべて");
    setAll(params.get("all") === "true");
    setLimit(Math.max(12, Number(params.get("limit")) || 12));
  }, [storageKey]);
  useEffect(() => {
    const save = () =>
      sessionStorage.setItem(
        storageKey,
        new URLSearchParams({
          query,
          filter,
          all: String(all),
          limit: String(limit),
        }).toString()
      );
    window.addEventListener("lite:before-ruby-reload", save);
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      window.removeEventListener("lite:before-ruby-reload", save);
    };
  }, [storageKey, query, filter, all, limit]);
  const initial = !all && !query && filter === "すべて";
  const list = searchCards(bills, all ? undefined : current.id, query, filter);
  const featured = bills
    .filter((b) => b.sessionId === current.id && b.order !== null)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const overview = initial && featured.length > 0;
  const cards = overview
    ? list.filter((b) => b.order === null).slice(0, 2)
    : list.slice(0, limit);
  return (
    <section className="bills" id="news-bills">
      {featured.length > 0 && (
        <>
          <h2>
            注目の議案 <small>{current.name}</small>
          </h2>
          <LeadStory b={featured[0]} base={config.base} />
          <div className="subnews">
            {featured.slice(1).map((b) => (
              <BillCard key={b.id} b={b} base={config.base} />
            ))}
          </div>
        </>
      )}
      <h2>議案・報告を探す</h2>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <Search />
        <input
          type="search"
          aria-label="議案・報告を検索"
          placeholder="議案を検索　例：給食、介護"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(12);
          }}
        />
        <select
          aria-label="対象会期"
          value={all ? "all" : "now"}
          onChange={(e) => {
            setAll(e.target.value === "all");
            setLimit(12);
          }}
        >
          <option value="now">今会期</option>
          <option value="all">全会期</option>
        </select>
      </form>
      <div id="chips">
        {[
          "すべて",
          "予算・決算",
          "条例",
          "契約・財産",
          "人事",
          "報告",
          "その他",
        ].map((x) => (
          <Button
            variant="ghost"
            key={x}
            aria-pressed={filter === x}
            onClick={() => {
              setFilter(x);
              setLimit(12);
            }}
          >
            {x}
          </Button>
        ))}
      </div>
      <div className="sectionTitle">
        <h3>
          {overview
            ? "今会期の議案・報告"
            : query
              ? "検索結果"
              : filter === "すべて"
                ? "議案・報告"
                : filter}
        </h3>
        <span id="count" aria-live="polite">
          {list.length}件
        </span>
        {!initial && (
          <Button
            variant="ghost"
            id="reset"
            onClick={() => {
              setAll(false);
              setFilter("すべて");
              setQuery("");
              setLimit(12);
            }}
          >
            条件をクリア
          </Button>
        )}
      </div>
      <div className={overview ? "brief" : undefined}>
        {cards.map((b) => (
          <BillCard
            b={b}
            key={b.id}
            base={config.base}
            name={
              all ? sessions.find((s) => s.id === b.sessionId)?.name : undefined
            }
          />
        ))}
      </div>
      {!list.length && (
        <p>
          {initial
            ? "この会期の議案はまだ掲載されていません。"
            : "該当する議案はありません。条件を変えてお試しください。"}
        </p>
      )}
      {overview ? (
        <a className="wide" href={periodPath(config.base, current) + "bills/"}>
          今会期の議案・報告をすべて見る（{list.length}件）
        </a>
      ) : (
        list.length > limit && (
          <Button
            className="wide"
            variant="ghost"
            onClick={() => setLimit(limit + 12)}
          >
            さらに表示（残り{list.length - limit}件）
          </Button>
        )
      )}
    </section>
  );
}

function Sidebar({
  s,
  base,
  today,
}: {
  s: Period;
  base: string;
  today: string;
}) {
  const events = s.events.length
    ? s.events
    : [
        { start: s.start, label: "開会", end: undefined },
        ...(s.end ? [{ start: s.end, label: "閉会", end: undefined }] : []),
      ];
  return (
    <aside>
      <section className="side" id="schedule">
        <h2>
          <CalendarDays />
          議会日程
        </h2>
        <ol>
          {events.map((e) => {
            const active = today >= e.start && today <= (e.end ?? e.start);
            return (
              <li
                key={e.start + e.label}
                className={active ? "today" : undefined}
              >
                <time dateTime={e.start}>
                  {md(e.start)}
                  {e.end && e.end !== e.start
                    ? "–" +
                      (e.start.slice(0, 7) === e.end.slice(0, 7)
                        ? Number(e.end.slice(8))
                        : md(e.end))
                    : ""}
                </time>
                <span className="label">{e.label}</span>
                {active && <b>本日</b>}
              </li>
            );
          })}
        </ol>
        {s.scheduleUrl && (
          <a className="ext" href={s.scheduleUrl}>
            公式の会期日程を見る ↗
          </a>
        )}
      </section>
      {s.committees.length > 0 && (
        <section className="side" id="recent-meetings">
          <h2>最近の委員会</h2>
          {s.committees.slice(0, 3).map((c) => (
            <a key={c.href} className="row" href={c.href}>
              <span className="label">
                {md(c.date)}　{c.name}
              </span>
              <ArrowRight />
            </a>
          ))}
          <a className="row" href={base + "/committees/"}>
            <span className="label">委員会一覧へ</span>
            <ArrowRight />
          </a>
        </section>
      )}
    </aside>
  );
}

function Archive({
  s,
  base,
  sessions,
}: {
  s: Period;
  base: string;
  sessions: Period[];
}) {
  const index = sessions.indexOf(s),
    prev = sessions[index + 1],
    next = sessions[index - 1];
  const path = periodPath(base, s);
  return (
    <section id="archive">
      <div className="turn">
        {prev ? <a href={periodPath(base, prev)}>← 前の会期</a> : <span />}
        {next && <a href={periodPath(base, next)}>次の会期 →</a>}
      </div>
      <h2>{s.name}</h2>
      <p>
        {s.start} 〜 {s.end ?? "閉会日未登録"}
      </p>
      <div className="record">
        {s.bills > 0 ? (
          <a className="row" href={path + "bills/"}>
            議案・報告　{s.bills}件 →
          </a>
        ) : (
          <p>議案・報告の掲載はありません</p>
        )}
        {s.questions > 0 ? (
          <a className="row" href={path + "questions/"}>
            一般質問・代表質問　{s.questions}件 →
          </a>
        ) : (
          <p>一般質問・代表質問の掲載はありません</p>
        )}
        <div id="committees">
          {s.committees.length ? (
            s.committees.map((c) => (
              <a className="row" key={c.href} href={c.href}>
                {c.name}　{c.date} →
              </a>
            ))
          ) : (
            <p>この会期の委員会の掲載はありません</p>
          )}
        </div>
      </div>
      {s.url && (
        <a className="ext" href={s.url}>
          議会の原資料を確認する ↗
        </a>
      )}
    </section>
  );
}

export function PortalHome({
  config,
  sessions,
  bills = [],
  view = "home",
  slug,
  children,
}: Overview & {
  bills?: Card[];
  view?: "home" | "budget" | "themes" | "session";
  slug?: string;
  children?: ReactNode;
}) {
  const { city, hero, home, base } = config;
  const [today, setToday] = useState(config.today);
  useEffect(() => {
    const refresh = () =>
      setToday(new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10));
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, []);
  const s = periodFor(sessions, today),
    current = sessions.find((m) => m.slug === slug);
  const latest = latestFlash(config.flash, (current ?? s)?.id);

  if (view === "budget" || view === "themes") {
    return (
      <div className="reader">
        <SectionNav
          view={view}
          links={{
            base,
            budget: config.budget,
            themes: config.themes,
            flashId: config.flash[0]?.id,
            hasSessions: sessions.length > 0,
          }}
        />
        <div className="crumbs">
          <a href={base + "/"}>議会トップ</a>　/　
          {view === "budget" ? "予算の推移" : "テーマ別特集"}
        </div>
        <div className="li-page lp-insight">{children}</div>
        <a className="return" href={base + "/"}>
          ← 議会トップへ戻る
        </a>
      </div>
    );
  }
  if (view === "home") {
    const featured = bills.some(
      (b) => b.sessionId === s?.id && b.order !== null
    );
    const questions = sessions.some((p) => p.questions && p.start <= today);
    return (
      <div className="lp lp-home news">
        <div className="wrap">
          <Headlines config={config} hasSessions={sessions.length > 0} />
          {(config.preparing || !s) && (
            <p className="record">データ準備中です。</p>
          )}
          {s && (
            <>
              <Progress s={s} today={today} base={base} />
              <nav className="news-links" aria-label="議会情報">
                <a href="#news-bills">
                  {featured ? "注目の議案" : "議案・報告"}
                </a>
                <a href="#schedule">議会日程</a>
                {questions && <a href="#local-stories">一般質問</a>}
                <a
                  href={
                    s.committees.length
                      ? "#recent-meetings"
                      : base + "/committees/"
                  }
                >
                  委員会
                </a>
              </nav>
            </>
          )}
          <div className="news-layout">
            {s && (
              <Bills
                key={s.id}
                config={config}
                sessions={sessions}
                bills={bills}
                current={s}
              />
            )}
            <Discover config={config} />
            {s && <Sidebar base={base} s={s} today={today} />}
          </div>
          <LocalStories sessions={sessions} base={base} today={today} />
          <Years sessions={sessions} base={base} />
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="lp lp-home">
        <section
          className="hero"
          style={
            hero
              ? {
                  backgroundImage:
                    "linear-gradient(90deg,rgba(4,36,32,.81),rgba(6,40,30,.43) 41%,rgba(0,20,20,.02) 78%),url(" +
                    base +
                    "/hero.webp)",
                }
              : undefined
          }
        >
          <div className="wrap">
            <div className="kicker">
              {home.region} {city}　／　非公式サイト
              {config.sample ? "（架空のサンプル）" : ""}
            </div>
            <h1>{city}議会のいま</h1>
            <p>{home.tagline ?? "まちの議案と議員の質問を、わかりやすく。"}</p>
            {hero && home.caption && <small>{home.caption}</small>}
          </div>
        </section>
        <div className="wrap">
          {latest && current && (
            <a className="flash-link" href={base + "/flash/" + latest.id + "/"}>
              <MessageCircle aria-hidden />
              <strong>議会速報</strong>
              <span>
                {md(latest.date)}　{latest.title}のやり取りを読む
              </span>
              <ArrowRight aria-hidden />
            </a>
          )}
          <Browse
            config={config}
            sessions={sessions}
            current={current}
            view={view}
          />
          {current && <Archive s={current} sessions={sessions} base={base} />}
        </div>
      </div>
      {children && <div className="li-page lp-insight">{children}</div>}
    </>
  );
}
