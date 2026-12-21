import { notFound } from "next/navigation";
import type { PublicData } from "./adapter";
import { DirectoryList, type Entry, EntryRow } from "./directory-list";
import type { Portal } from "./portal-utils";

export type DirectoryView =
  | "people"
  | "profile"
  | "archive"
  | "history"
  | "years";
type Member = PublicData["members"][number];
const faction = (m: Member) =>
  m.factionName ?? (m.unaffiliated ? "無所属" : "会派未確認");
function year(day: string) {
  const era = new Intl.DateTimeFormat("ja-JP-u-ca-japanese", {
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(day));
  return day.slice(0, 4) + "年（" + era + "）";
}
function records(model: PublicData, portal: Portal) {
  const base = portal.config.base;
  const sessions = new Map(
    portal.sessions.flatMap((s) =>
      s.committees.map((c) => [c.href, s.name] as const)
    )
  );
  return model.meetings.map((m) => {
    const href = base + "/committees/" + m.committeeSlug + "/" + m.id + "/";
    const stage =
      m.evidence === "minutes"
        ? "会議録"
        : m.evidence === "video"
          ? "録画速報"
          : m.evidence === "schedule"
            ? "関連資料・日程（会議録未確認）"
            : "掲載資料";
    const row: Entry = {
      href,
      group: year(m.meetingDate),
      date: m.meetingDate,
      meta: [m.meetingDate, sessions.get(href), stage]
        .filter(Boolean)
        .join("　"),
      title: m.committeeName,
      text: m.summary || m.title,
      keywords: m.topics.map((t) => t.title).join(" "),
    };
    return { m, row };
  });
}
export function activities(model: PublicData, portal: Portal, id: string) {
  const entries: Entry[] = [];
  const base = portal.config.base;
  for (const q of model.questions) {
    if (q.questioner_id !== id) continue;
    const session = portal.sessions.find((s) => s.id === q.council_session_id);
    if (!session) continue;
    const href = base + "/questions/" + q.id + "/";
    const type = q.question_type === "representative" ? "代表質問" : "一般質問";
    const date = new Date(session.start);
    date.setUTCDate(date.getUTCDate() + q.session_day - 1);
    const day = date.toISOString().slice(0, 10);
    entries.push({
      date: day,
      group: type,
      title: session.name + "　" + type,
      meta: day + "　" + q.topics.length + "テーマ",
      href,
      text: q.summary ?? undefined,
      source: q.source_url,
      links: q.topics.map((t, i) => ({
        href: href + "#topic-" + (i + 1),
        title: t.title,
      })),
    });
  }
  for (const { m, row } of records(model, portal)) {
    const a = m.attendance.find((a) => a.member_id === id);
    if (a)
      entries.push({
        ...row,
        group: "委員会",
        meta: row.meta + (a.spoke ? "　出席・発言確認" : "　出席確認"),
        source: m.sourceUrl,
      });
  }
  for (const d of model.recordings) {
    if (d.memberIds.includes(id))
      entries.push({
        date: d.date,
        group: "速報",
        meta: d.date + "　録画速報・要約",
        href: base + "/flash/" + d.id + "/",
        title: d.title,
      });
  }
  return entries.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export function directoryPage(
  model: PublicData,
  portal: Portal,
  view: DirectoryView,
  slug?: string
) {
  const { base, updated } = portal.config;
  const meetings = records(model, portal);
  const committees = Array.from(
    new Set(meetings.map((x) => x.m.committeeSlug))
  ).map((key) => {
    const list = meetings.filter((x) => x.m.committeeSlug === key);
    return {
      key,
      name: list[0].m.committeeName,
      kind: list[0].m.kind ?? "委員会",
      list,
    };
  });
  const member =
    view === "profile"
      ? (model.members.find((m) => m.slug === slug) ?? notFound())
      : null;
  const committee =
    view === "history"
      ? (committees.find((c) => c.key === slug) ?? notFound())
      : null;
  const title =
    member?.name ??
    committee?.name ??
    (view === "people"
      ? "議員を探す"
      : view === "years"
        ? "過去の議会一覧"
        : "委員会アーカイブ");
  const entries = member ? activities(model, portal, member.id) : [];
  const info = member
    ? faction(member)
    : committee
      ? committee.kind + "　掲載 " + committee.list.length + "回"
      : view === "people"
        ? "掲載議員 " + model.members.length + "人"
        : view === "years"
          ? "全 " + portal.sessions.length + " 会期"
          : committees.length + "委員会　掲載 " + meetings.length + "回";
  return {
    title,
    body: (
      <div className="la directory">
        <div className="sheet">
          <nav className="crumb">
            <a href={base + "/"}>ホーム</a>　/　
            {member && (
              <>
                <a href={base + "/members/"}>議員一覧</a>　/　
              </>
            )}
            {committee && (
              <>
                <a href={base + "/committees/"}>委員会</a>　/　
              </>
            )}
            {title}
          </nav>
          <div className="lead">
            <span>{portal.config.city}　議会情報</span>
            <h1>{title}</h1>
            <em>{info}</em>
            {member && (
              <>
                <p>{member.committeeNames.join("　")}</p>
                <small>
                  掲載時点の所属情報（サイト更新日 {updated}
                  ）。過去の所属は異なる場合があります。
                </small>
                {member.officialProfileUrl && (
                  <a className="source" href={member.officialProfileUrl}>
                    公式プロフィール ↗
                  </a>
                )}
              </>
            )}
          </div>
          {view === "people" && (
            <DirectoryList
              mode="people"
              items={model.members.map((m) => ({
                href: base + "/members/" + m.slug + "/",
                title: m.name,
                group: faction(m),
                meta: faction(m),
                keywords: [m.nameKana, ...m.committeeNames].join(" "),
              }))}
            />
          )}
          {view === "years" && (
            <DirectoryList
              mode="sessions"
              items={portal.sessions.map((s) => ({
                group: year(s.start),
                title: s.name,
                meta: s.start + " 〜 " + (s.end ?? "閉会日未確認"),
                href: base + "/sessions/" + s.slug + "/",
                type: s.name.includes("臨時会")
                  ? "臨時会"
                  : s.name.includes("定例会")
                    ? "定例会"
                    : "その他",
                text:
                  "掲載分　議案・報告 " +
                  s.bills +
                  "件　質問 " +
                  s.questions +
                  "件　委員会 " +
                  s.committees.length +
                  "回",
              }))}
            />
          )}
          {member && (
            <div className="columns">
              <DirectoryList mode="activity" items={entries} />
              <aside>
                <h2>関連リンク</h2>
                {entries.length > 0 && (
                  <p>
                    本会議の質問{" "}
                    {entries.filter((e) => e.group.endsWith("質問")).length ||
                      "未掲載"}
                    　委員会の出席{" "}
                    {entries.filter((e) => e.group === "委員会").length ||
                      "未掲載"}
                    <small>掲載記録に基づく回数</small>
                  </p>
                )}
                <a className="row" href={base + "/members/"}>
                  議員一覧 →
                </a>
                <a className="row" href={base + "/sessions/"}>
                  過去の議会 →
                </a>
                <a className="row" href={base + "/committees/"}>
                  委員会 →
                </a>
              </aside>
            </div>
          )}
          {committee && (
            <DirectoryList
              mode="history"
              items={committee.list.map((x) => x.row)}
            />
          )}
          {view === "archive" && (
            <div className="columns">
              <section>
                <h2>最近の開催記録</h2>
                <div className="records">
                  {meetings.slice(0, 6).map(({ row }) => (
                    <EntryRow key={row.href} item={row} />
                  ))}
                </div>
              </section>
              <aside>
                <h2>委員会別に探す</h2>
                {Array.from(new Set(committees.map((c) => c.kind))).map(
                  (kind) => (
                    <section key={kind}>
                      <h3>{kind}</h3>
                      {committees
                        .filter((c) => c.kind === kind)
                        .map((c) => (
                          <a
                            className="row"
                            key={c.key}
                            href={base + "/committees/" + c.key + "/"}
                          >
                            {c.name} →
                            <small>
                              掲載 {c.list.length}回　最新 {c.list[0].row.date}
                            </small>
                          </a>
                        ))}
                    </section>
                  )
                )}
              </aside>
            </div>
          )}
        </div>
      </div>
    ),
  };
}
