import {
  ArrowDown,
  ArrowRight,
  ChartNoAxesColumn,
  MessageCircle,
} from "lucide-react";
import { compact } from "./insights";
import {
  type Card,
  category,
  latestFlash,
  type Period,
  type Portal,
} from "./portal-utils";

type Config = Portal["config"];
export function Headlines({
  config,
  hasSessions,
}: {
  config: Config;
  hasSessions: boolean;
}) {
  const { base, city, home, updated, budget, themes, sample } = config;
  const flash = latestFlash(config.flash);
  return (
    <>
      <nav className="news-nav" aria-label="主要メニュー">
        <a aria-current="page" href={base + "/"}>
          最新
        </a>
        {hasSessions && <a href="#years">会期アーカイブ</a>}
        {budget && <a href={base + "/budget/"}>予算の推移</a>}
        {themes && <a href={base + "/themes/"}>テーマ別特集</a>}
      </nav>
      <div className="news-title">
        <div>
          <small>
            {home.region} {city}　非公式サイト{sample && "（架空のサンプル）"}
          </small>
          <h1>{city}議会のいま</h1>
          {home.tagline && <p>{home.tagline}</p>}
        </div>
        <time dateTime={updated}>{updated.replaceAll("-", "/")} 更新</time>
      </div>
      {flash && (
        <a className="bulletin" href={base + "/flash/" + flash.id + "/"}>
          <b>
            <MessageCircle aria-hidden />
            議会速報
          </b>
          <span>
            {flash.date.slice(5).replace("-", "/")}　{flash.title}
          </span>
          <strong>
            速報文字起こし <ArrowRight aria-hidden />
          </strong>
        </a>
      )}
    </>
  );
}

export function LeadStory({ b, base }: { b: Card; base: string }) {
  const c = b.comparison;
  return (
    <a className="news-lead" href={base + "/bills/" + b.id + "/"}>
      <div>
        <small>
          {category(b)}　｜　{b.number}　{b.label}
        </small>
        <h3>{b.title}</h3>
        <p>
          {c && b.summary.includes("。")
            ? b.summary.slice(0, b.summary.indexOf("。") + 1)
            : b.summary}
        </p>
        {c && c.note !== b.summary && <p>{c.note}</p>}
        <b>
          議案の内容を読む <ArrowRight aria-hidden />
        </b>
      </div>
      {c && (
        <div className="numbers">
          <span>{c.label}</span>
          <strong>{c.before}</strong>
          <ArrowDown aria-hidden />
          <strong>{c.after}</strong>
          <span>{c.badge}</span>
        </div>
      )}
    </a>
  );
}
export function Discover({ config }: { config: Config }) {
  const { city, base, budgetSummary: budget, topics } = config;
  if (!budget && !topics.length) return null;
  return (
    <section className="discover">
      <h2>{city}のいまを知る</h2>
      <div className="discover-grid">
        {budget && (
          <a className="budget-link" href={base + "/budget/"}>
            <h3>
              <ChartNoAxesColumn aria-hidden />
              予算の推移
            </h3>
            <strong>{compact(budget.total)}</strong>
            <p>{budget.year}年度 一般会計当初予算（歳出）</p>
            <b>年度ごとの予算を見る →</b>
          </a>
        )}
        {topics.length > 0 && (
          <div className="topic-links">
            <h3>テーマ別特集</h3>
            <div>
              {topics.map((t) => (
                <a key={t.id} href={base + "/themes/#" + t.id}>
                  {t.name} <ArrowRight aria-hidden />
                </a>
              ))}
            </div>
            <a href={base + "/themes/"}>テーマ別特集をすべて見る →</a>
          </div>
        )}
      </div>
    </section>
  );
}
export function LocalStories({
  sessions,
  base,
  today,
}: {
  sessions: Period[];
  base: string;
  today: string;
}) {
  const period = sessions.find((s) => s.start <= today && s.stories.length);
  const latest = sessions.find((s) => s.start <= today && s.questions);
  const questions = period ?? latest;
  if (!questions) return null;
  return (
    <section id="local-stories">
      <h2>
        暮らしの話題 <small>{questions.name}の質問</small>
      </h2>
      <div className="news-grid">
        {questions.stories.map((story) => (
          <a key={story.href} href={story.href}>
            <small>{story.label}</small>
            <h3>{story.title}</h3>
            <p>{story.text}</p>
            <b>{story.author}　→</b>
          </a>
        ))}
      </div>
      {latest && latest.id !== questions.id && (
        <a
          className="wide"
          href={base + "/sessions/" + latest.slug + "/questions/"}
        >
          {latest.name}の質問一覧 →
        </a>
      )}
      <a
        className="wide"
        href={base + "/sessions/" + questions.slug + "/questions/"}
      >
        一般質問・代表質問をテーマや議員名から探す →
      </a>
    </section>
  );
}
export function Years({
  sessions,
  base,
}: {
  sessions: Period[];
  base: string;
}) {
  const years = Array.from(new Set(sessions.map((s) => s.start.slice(0, 4))));
  if (!years.length) return null;
  return (
    <section id="years">
      <h2>会期アーカイブ</h2>
      {years.map((y, index) => (
        <details key={y} open={index === 0}>
          <summary>
            {new Intl.DateTimeFormat("ja-JP-u-ca-japanese", {
              year: "numeric",
            }).format(new Date(y + "-12-31"))}
            （{y}年）
          </summary>
          <div>
            {sessions
              .filter((s) => s.start.startsWith(y))
              .map((s) => (
                <a key={s.id} href={base + "/sessions/" + s.slug + "/"}>
                  {s.name} →
                </a>
              ))}
          </div>
        </details>
      ))}
    </section>
  );
}
