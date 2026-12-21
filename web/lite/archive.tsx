import { notFound } from "next/navigation";
import { FactionStanceCard } from "../src/features/bills/client/components/bill-detail/faction-stance-card";
import { MemberStanceCard } from "../src/features/bills/client/components/bill-detail/member-stance-card";
import { BillContent } from "../src/features/bills/server/components/bill-detail/bill-content";
import type { PublicData } from "./adapter";
import {
  Answers,
  BillList,
  BillRow,
  Picker,
  QuestionList,
} from "./archive-controls";
import { relatedBill, reviewResult } from "./archive-links";
import { type DirectoryView, directoryPage } from "./directory";
import {
  type Card,
  category,
  latestFlash,
  type Period,
  type Portal,
} from "./portal-utils";

type Meeting = PublicData["meetings"][number];
type Bill = PublicData["bills"][number];
type Params = { slug?: string; id?: string; meetingId?: string };
type View =
  | "session"
  | "bills"
  | "questions"
  | "bill"
  | "question"
  | "meeting"
  | DirectoryView;
function meetingsByName(s: Period) {
  const groups = new Map<string, Period["committees"]>();
  for (const c of s.committees) {
    if (!groups.has(c.name)) groups.set(c.name, []);
    groups.get(c.name)?.push(c);
  }
  return Array.from(groups);
}
function Meetings({ s }: { s: Period }) {
  return (
    <section id="committees">
      <h2>委員会の記録</h2>
      {!s.committees.length && <p>この会期の委員会の掲載はありません。</p>}
      {meetingsByName(s).map(([name, dates]) =>
        dates.length > 1 ? (
          <details key={name}>
            <summary>
              {name}　{dates.length}回
            </summary>
            {dates.map((c) => (
              <a className="row" key={c.href} href={c.href}>
                {c.date}　記録を見る →
              </a>
            ))}
          </details>
        ) : (
          <a key={name} className="row" href={dates[0].href}>
            <small>{dates[0].date}</small>
            {name} →
          </a>
        )
      )}
    </section>
  );
}
function Review({
  m,
  bills,
  base,
  s,
}: {
  m: Meeting;
  bills: Card[];
  base: string;
  s?: Period;
}) {
  const results = Array.from(
    new Set(m.topics.map((t) => reviewResult(t.summary)))
  );
  return (
    <div className="columns">
      <div>
        <div className="lead">
          <span>{m.meetingDate}　委員会</span>
          <h1>{m.committeeName}</h1>
          <p>{m.title}</p>
          {results.some((r) => r !== "その他の議題") && (
            <>
              <h3>委員会段階の審査結果</h3>
              <div className="metrics">
                {results.map((r) => (
                  <a key={r} href={"#result-" + results.indexOf(r)}>
                    {r}{" "}
                    <em>
                      {
                        m.topics.filter((t) => reviewResult(t.summary) === r)
                          .length
                      }
                    </em>{" "}
                    件
                  </a>
                ))}
              </div>
              <small>本会議の最終議決は各議案の詳細でご確認ください。</small>
            </>
          )}
        </div>
        {m.summary && (
          <div className="paper">
            <p>{m.summary}</p>
          </div>
        )}
        {results.map((r, i) => (
          <section key={r} id={"result-" + i}>
            <h2>{results.length === 1 && r === "その他の議題" ? "議題" : r}</h2>
            <div className="paper">
              {m.topics
                .filter((t) => reviewResult(t.summary) === r)
                .map((t) => {
                  const match = relatedBill(t.title, bills);
                  return (
                    <div className="row" key={t.id} id={t.id}>
                      <h3>{t.title}</h3>
                      {t.summary && <p>{t.summary}</p>}
                      {match && (
                        <a
                          className="source"
                          href={base + "/bills/" + match.id + "/"}
                        >
                          議案の詳細 →
                        </a>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        ))}
        {m.sourceUrl && (
          <a className="source" href={m.sourceUrl}>
            委員会の原資料 ↗
          </a>
        )}
      </div>
      <aside>
        {s && <Meetings s={s} />}
        <a className="row" href={base + "/committees/" + m.committeeSlug + "/"}>
          この委員会の開催履歴 →
        </a>
      </aside>
    </div>
  );
}
function Article({
  bill,
  b,
  base,
  bills,
  meetings,
}: {
  bill: Bill;
  b: Card;
  base: string;
  bills: Card[];
  meetings: Meeting[];
}) {
  const relatedIds = new Set<string>();
  const records = meetings.filter((m) => {
    const ids = m.topics.map((t) => relatedBill(t.title, bills)?.id);
    if (!ids.includes(b.id)) return false;
    for (const id of ids) if (id && id !== b.id) relatedIds.add(id);
    return true;
  });
  const related = bills.filter((other) => relatedIds.has(other.id));
  return (
    <div className="columns">
      <article>
        <div className="lead">
          <span>
            {b.number}　{category(b)}　<strong>{b.label}</strong>
          </span>
          <h1>{b.title}</h1>
          {b.title !== b.name && <p>{b.name}</p>}
        </div>
        <div className="paper" id="overview">
          {b.summary && (
            <>
              <h2>概要</h2>
              <p>{b.summary}</p>
            </>
          )}
          {b.comparison && (
            <section>
              <h3>
                {b.comparison.label}　{b.comparison.badge}
              </h3>
              <p>
                {b.comparison.before} → {b.comparison.after}
              </p>
              <small>{b.comparison.note}</small>
            </section>
          )}
          {bill.bill_content?.content && (
            <section id="article">
              <h2>詳しい内容</h2>
              <BillContent bill={bill} />
            </section>
          )}
          {bill.discussion_summary && (
            <section id="discussion">
              <h2>議論の概要</h2>
              <p>{bill.discussion_summary}</p>
            </section>
          )}
          {bill.faction_stances.length > 0 && (
            <FactionStanceCard
              stances={bill.faction_stances}
              billStatus={bill.status}
            />
          )}
          {bill.member_stances.length > 0 && (
            <MemberStanceCard
              stances={bill.member_stances}
              billStatus={bill.status}
            />
          )}
          {bill.pdf_url && (
            <a className="source" id="pdf" href={bill.pdf_url}>
              議案の原資料 ↗
            </a>
          )}
          {records.map((m) => (
            <a
              className="row"
              key={m.id}
              href={base + "/committees/" + m.committeeSlug + "/" + m.id + "/"}
            >
              {m.meetingDate}　{m.committeeName}の審査記録 →
            </a>
          ))}
        </div>
      </article>
      <aside>
        <h2>目次</h2>
        {b.summary && (
          <a className="row" href="#overview">
            概要
          </a>
        )}
        {bill.bill_content?.content && (
          <a className="row" href="#article">
            詳しい内容
          </a>
        )}
        {bill.discussion_summary && (
          <a className="row" href="#discussion">
            議論の概要
          </a>
        )}
        {bill.pdf_url && (
          <a className="row" href="#pdf">
            原資料
          </a>
        )}
        {related.length > 0 && (
          <>
            <h2>同じ委員会での審査</h2>
            {related.map((item) => (
              <a
                className="row"
                key={item.id}
                href={base + "/bills/" + item.id + "/"}
              >
                {item.title} →
              </a>
            ))}
          </>
        )}
      </aside>
    </div>
  );
}
export function archivePage(
  model: PublicData,
  portal: Portal,
  view: View,
  params: Params
) {
  if (
    view === "years" ||
    view === "people" ||
    view === "profile" ||
    view === "archive" ||
    view === "history"
  )
    return directoryPage(model, portal, view, params.slug);
  const {
    sessions,
    config: { base },
  } = portal;
  const bill =
    view === "bill" ? model.bills.find((b) => b.id === params.id) : undefined;
  const q =
    view === "question"
      ? model.questions.find((q) => q.id === params.id)
      : undefined;
  const m =
    view === "meeting"
      ? model.meetings.find(
          (m) => m.id === params.meetingId && m.committeeSlug === params.slug
        )
      : undefined;
  const s = sessions.find((s) =>
    m
      ? s.committees.some(
          (c) =>
            c.href ===
            base + "/committees/" + m.committeeSlug + "/" + m.id + "/"
        )
      : bill || q
        ? s.id === (bill ?? q)?.council_session_id
        : s.slug === params.slug
  );
  if (!s && !m) notFound();
  const bills = portal.bills.filter((b) => b.sessionId === s?.id);
  const questions = model.questions.filter(
    (q) => q.council_session_id === s?.id
  );
  const people = new Set(questions.map((q) => q.questioner_name)).size;
  const topics = questions.reduce((n, q) => n + q.topics.length, 0);
  const featured = bills
    .filter((b) => b.order !== null)
    .sort((a, b) => Number(a.order) - Number(b.order));
  const [first, ...rest] = featured.length ? featured : bills;
  const index = s ? sessions.indexOf(s) : -1;
  const path = (p: Period) => base + "/sessions/" + p.slug + "/";
  const url = s ? path(s) : base + "/";
  const flash = latestFlash(portal.config.flash, s?.id);
  const active = bill ? "bills" : q ? "questions" : m ? "committees" : view;
  const tabs = [
    ["session", "会期まとめ", ""],
    ["bills", "議案・報告 " + bills.length + "件", "bills/"],
    ["questions", "一般質問 " + people + "人", "questions/"],
    [
      "committees",
      "委員会 " + (s?.committees.length ?? 0) + "回",
      "#committees",
    ],
  ];
  const title =
    bill?.name ??
    q?.questioner_name ??
    m?.title ??
    (view === "session"
      ? s?.name
      : tabs.find((t) => t[0] === view)?.[1] + " ｜ " + s?.name);
  return {
    title,
    body: (
      <div className="la">
        <div className="sheet">
          <nav className="crumb">
            <a href={base + "/"}>ホーム</a>　/　
            <a href={base + "/sessions/"}>過去の会期</a>
            {s && (
              <>
                　/　<a href={url}>{s.name}</a>
              </>
            )}
            {view !== "session" &&
              "　/　" +
                (bill
                  ? "議案詳細"
                  : q
                    ? "質問・答弁"
                    : m
                      ? "委員会"
                      : view === "bills"
                        ? "議案・報告"
                        : "一般質問")}
          </nav>
          {s && (
            <>
              <div className="line period">
                <div>
                  {view === "session" ? <h1>{s.name}</h1> : <b>{s.name}</b>}
                  <small>
                    {s.start} 〜 {s.end ?? "閉会日未登録"}
                  </small>
                </div>
                <Picker
                  choices={sessions.map(({ name, start, slug }) => ({
                    name,
                    start,
                    slug,
                  }))}
                  current={{ name: s.name, start: s.start, slug: s.slug }}
                  base={base}
                />
                <div className="turn">
                  {sessions[index + 1] && (
                    <a href={path(sessions[index + 1])}>← 前の会期</a>
                  )}
                  {sessions[index - 1] && (
                    <a href={path(sessions[index - 1])}>次の会期 →</a>
                  )}
                </div>
              </div>
              <nav className="tabs">
                {tabs.map(([id, label, tail]) => (
                  <a
                    key={id}
                    href={url + tail}
                    aria-current={id === active ? "page" : undefined}
                  >
                    {label}
                  </a>
                ))}
              </nav>
            </>
          )}
          {view === "session" && s && (
            <div className="columns">
              <div>
                {first ? (
                  <>
                    <a
                      className="lead"
                      href={base + "/bills/" + first.id + "/"}
                    >
                      <span>
                        {featured.length ? "注目の議案・報告" : "議案・報告"}　
                        {first.number}　<strong>{first.label}</strong>
                      </span>
                      <h2>{first.title}</h2>
                      <p>{first.summary}</p>
                      <b>詳しく読む　→</b>
                    </a>
                    <div className="paper">
                      {rest.slice(0, 2).map((b) => (
                        <BillRow key={b.id} bill={b} base={base} />
                      ))}
                      <a className="source" href={url + "bills/"}>
                        議案・報告をすべて見る（{bills.length}件） →
                      </a>
                    </div>
                  </>
                ) : (
                  <p>議案・報告の掲載はありません。</p>
                )}
                <h2>一般質問・代表質問</h2>
                {people ? (
                  <>
                    <QuestionList questions={questions} base={base} preview />
                    <a className="source" href={url + "questions/"}>
                      {people}人の質問を見る →
                    </a>
                  </>
                ) : (
                  <p>質問の掲載はありません。</p>
                )}
              </div>
              <aside>
                <Meetings s={s} />
                {flash && (
                  <a
                    className="source"
                    href={base + "/flash/" + flash.id + "/"}
                  >
                    議会速報 →
                  </a>
                )}
                {s.events.length > 0 && (
                  <details>
                    <summary>会期日程</summary>
                    {s.events.map((e) => (
                      <p key={e.start + e.label}>
                        {e.start}
                        {e.end && "〜" + e.end}　{e.label}
                      </p>
                    ))}
                  </details>
                )}
                {s.scheduleUrl && (
                  <a className="source" href={s.scheduleUrl}>
                    公式の会期日程 ↗
                  </a>
                )}
              </aside>
            </div>
          )}
          {view === "bills" && (
            <>
              <h1>議案・報告</h1>
              <BillList bills={bills} base={base} />
            </>
          )}
          {view === "questions" && (
            <>
              <div className="lead">
                <h1>一般質問・代表質問</h1>
                <div className="metrics">
                  <span>
                    <em>{people}</em> 人
                  </span>
                  <span>
                    <em>{topics}</em> テーマ
                  </span>
                </div>
              </div>
              <QuestionList questions={questions} base={base} />
            </>
          )}
          {q && (
            <>
              <div className="lead">
                <span>
                  {q.question_type === "representative"
                    ? "代表質問"
                    : "一般質問"}
                  　{q.questioner_party}
                </span>
                <h1>
                  {q.questioner_name}　<em>{q.topics.length}</em> テーマ
                </h1>
                {q.summary && <p>{q.summary}</p>}
              </div>
              <Answers q={q} />
              {!q.topics.length && q.source_url && (
                <a className="source" href={q.source_url}>
                  質問の原資料 ↗
                </a>
              )}
              <a className="source" href={url + "questions/"}>
                ← 質問一覧
              </a>
            </>
          )}
          {bill && (
            <Article
              bill={bill}
              base={base}
              bills={bills}
              b={bills.find((b) => b.id === bill.id) ?? notFound()}
              meetings={model.meetings.filter((m) =>
                s?.committees.some(
                  (c) =>
                    c.href ===
                    base + "/committees/" + m.committeeSlug + "/" + m.id + "/"
                )
              )}
            />
          )}
          {m && <Review m={m} bills={bills} base={base} s={s} />}
          {s?.url && (
            <a className="source" href={s.url}>
              議会の原資料を確認する ↗
            </a>
          )}
        </div>
      </div>
    ),
  };
}
