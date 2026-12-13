// biome-ignore lint/correctness/noUnusedImports: tsx uses React.createElement outside Next.js.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { questionMetaLabel } from "../src/features/general-questions/shared/utils/question-type-label";
import type { Council } from "./data";

const status = {
  preparing: "準備中",
  submitted: "提出済み",
  in_committee: "委員会審査中",
  plenary_session: "本会議で審議中",
  approved: "可決",
  rejected: "否決",
  adopted: "採択",
  partially_adopted: "一部採択",
  reported: "報告",
};
const stance = {
  for: "賛成",
  against: "反対",
  neutral: "中立",
  conditional_for: "条件付き賛成",
  conditional_against: "条件付き反対",
  considering: "検討中",
  continued_deliberation: "継続審議",
  absent: "欠席",
  other: "その他",
};
function Source({ href }: { href?: string | null }) {
  return href ? <a href={href}>原資料を見る ↗</a> : null;
}
function Bill({
  data,
  bill,
}: {
  data: Council;
  bill: Council["bills"][number];
}) {
  return (
    <details>
      <summary>
        <span>
          {bill.bill_number}　{status[bill.status]}
        </span>
        {bill.name}
      </summary>
      {data.contents
        .filter((c) => c.bill_id === bill.id)
        .map((c) => (
          <section key={c.id}>
            <small>
              {c.difficulty_level === "normal" ? "やさしい解説" : "詳しい解説"}
            </small>
            <h4>{c.title}</h4>
            <p>{c.summary}</p>
            <p>{c.content}</p>
          </section>
        ))}
      {bill.discussion_summary && <p>{bill.discussion_summary}</p>}
      {data.factionVotes
        .filter((v) => v.bill_id === bill.id)
        .map((v) => (
          <p key={v.id}>
            {`会派　${data.factions.get(v.faction_id)?.display_name}　${stance[v.type]}`}
          </p>
        ))}
      {data.memberVotes
        .filter((v) => v.bill_id === bill.id)
        .map((v) => (
          <p key={v.id}>
            {`議員　${data.members.get(v.member_id)?.name}　${stance[v.stance]}`}
          </p>
        ))}
      <Source href={bill.pdf_url} />
    </details>
  );
}
function Session({
  data,
  session,
}: {
  data: Council;
  session: Council["sessions"][number];
}) {
  const bills = data.bills.filter((b) => b.council_session_id === session.id);
  const questions = data.questions.filter(
    (q) => q.council_session_id === session.id
  );
  return (
    <article>
      <h2>{session.name}</h2>
      <small>
        {session.start_date} 〜 {session.end_date}　
        <Source href={session.council_url} />
      </small>
      <h3>議案　{bills.length}件</h3>
      {bills.map((b) => (
        <Bill key={b.id} data={data} bill={b} />
      ))}
      <h3>質問と答弁　{questions.length}件</h3>
      {questions.map((q) => (
        <details key={q.id}>
          <summary>
            <span>
              {questionMetaLabel(
                q.question_type,
                q.session_day,
                q.question_order
              )}
            </span>
            {q.questioner_name}　{q.summary}
          </summary>
          {q.topics.map((t) => (
            <section key={t.title}>
              <h4>{t.title}</h4>
              <p>質問　{t.question_summary}</p>
              <p>答弁　{t.answer_summary || "未掲載"}</p>
              <small>
                {t.answerer_role} {t.answerer_name}
              </small>
            </section>
          ))}
          <Source href={q.source_url} />
        </details>
      ))}
    </article>
  );
}
export function renderPage(data: Council) {
  const { site } = data;
  const active = [...data.members.values()].filter((m) => m.is_active);
  return (
    "<!doctype html>" +
    renderToStaticMarkup(
      <html lang="ja">
        {/* biome-ignore lint/style/noHeadElement: standalone static HTML, not a Next.js route */}
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          {site.sample && <meta name="robots" content="noindex" />}
          <title>{site.name}</title>
          <link rel="stylesheet" href="./style.css" />
        </head>
        <body>
          <main>
            <header>
              <small>地方議会の記録　／　非公式</small>
              <h1>{site.name}</h1>
              {site.sample && <strong>動作確認用の架空データです</strong>}
              <p>更新日　{site.updated}</p>
            </header>
            <nav>
              <a href="#sessions">定例会・臨時会</a>
              <a href="#committees">委員会</a>
              <a href="#members">議員</a>
            </nav>
            <div id="sessions">
              {data.sessions.length === 0 && <p>掲載中の会期はありません。</p>}
              {data.sessions.map((s) => (
                <Session key={s.id} session={s} data={data} />
              ))}
            </div>
            <article id="committees">
              <h2>委員会</h2>
              {!data.meetings.length && <p>掲載中の委員会はありません。</p>}
              {data.meetings.map((m) => (
                <details key={m.id}>
                  <summary>
                    <span>
                      {m.meeting_date}　{m.committee_name}
                    </span>
                    {m.title}
                  </summary>
                  <p>{m.summary}</p>
                  {data.topics
                    .filter((t) => t.meeting_id === m.id)
                    .map((t) => (
                      <section key={t.id}>
                        <h4>{t.title}</h4>
                        <p>{t.summary}</p>
                      </section>
                    ))}
                  <Source href={m.source_url} />
                </details>
              ))}
            </article>
            <article id="members">
              <h2>議員</h2>
              {!active.length && <p>掲載中の議員はありません。</p>}
              {active.map((m) => (
                <p key={m.id}>
                  {m.official_profile_url ? (
                    <a href={m.official_profile_url}>{m.name}</a>
                  ) : (
                    m.name
                  )}
                  　
                  {m.faction_id &&
                    data.factions.get(m.faction_id)?.display_name}
                </p>
              ))}
            </article>
            <footer>
              運営　{site.operator}
              <p>
                自治体・議会・チームみらいの公式サイトではありません。正確な内容は原資料をご確認ください。
              </p>
              <a href={site.sourceCodeUrl}>ソースコード</a>　
              <a href="https://gikai.team-mir.ai/">みらい議会（国会版）</a>
            </footer>
          </main>
        </body>
      </html>
    )
  );
}
