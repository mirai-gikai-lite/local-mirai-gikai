import { createHash } from "node:crypto";
import type { BillWithContent } from "../src/features/bills/shared/types";
import { summarizeBillStatuses } from "../src/features/bills/shared/utils/summarize-bill-statuses";
import type { CommitteeMeetingDetail } from "../src/features/committee-minutes/shared/types";
import { buildArchives } from "../src/features/committee-minutes/shared/utils/build-archives";
import type { PastCouncilSession } from "../src/features/council-sessions/shared/types";
import type { GeneralQuestion } from "../src/features/general-questions/shared/types";
import type { CouncilMemberDetail } from "../src/features/members/shared/types";
import type { Council } from "./data";

export function adapt(data: Council, today: string) {
  const dates = {
    created_at: data.site.updated,
    updated_at: data.site.updated,
  };
  const sessions = data.sessions.map(
    (s) =>
      ({
        ...dates,
        ...s,
        slug: s.slug ?? s.id,
        council_url: s.council_url ?? null,
        end_date: s.end_date ?? null,
        is_active:
          s.start_date <= today && (s.end_date ?? s.start_date) >= today,
        schedule_milestones: null,
        hasBills: data.bills.some((b) => b.council_session_id === s.id),
        hasQuestions: data.questions.some((q) => q.council_session_id === s.id),
      }) satisfies PastCouncilSession
  );
  const questions = data.questions.map(
    (q) =>
      ({
        ...dates,
        ...q,
        questioner_number: null,
        questioner_party: q.questioner_party ?? null,
        summary: q.summary ?? null,
        source_url: q.source_url ?? null,
        topics: q.topics.map((t) => ({
          ...t,
          answerer_name: t.answerer_name ?? "",
          answerer_role: t.answerer_role ?? "",
        })),
      }) satisfies GeneralQuestion
  );
  const meetings = data.meetings.map(
    (m) =>
      ({
        id: m.id,
        committeeName: m.committee_name,
        committeeSlug:
          m.committee_slug ??
          createHash("sha256")
            .update(m.committee_name)
            .digest("hex")
            .slice(0, 16),
        committeeType: null,
        kind: m.committee_kind,
        evidence: m.evidence,
        attendance: m.attendance ?? [],
        meetingDate: m.meeting_date,
        title: m.title,
        sourceId: null,
        sourceUrl: m.source_url ?? null,
        summary: m.summary ?? null,
        speechCount: null,
        speeches: [],
        topics: data.topics
          .filter((t) => t.meeting_id === m.id)
          .map((t) => ({
            id: t.id,
            title: t.title,
            summary: t.summary ?? null,
            topicOrder: t.topic_order,
            discussionSummary: null,
            speakers: [],
            startVoiceNo: null,
            endVoiceNo: null,
          })),
      }) satisfies CommitteeMeetingDetail & {
        kind?: string;
        evidence?: string;
        attendance: NonNullable<typeof m.attendance>;
      }
  );
  const members = [...data.members.values()].map(
    (m) =>
      ({
        id: m.id,
        name: m.name,
        slug: m.slug ?? m.id,
        nameKana: m.name_kana ?? null,
        committeeNames: m.committee_names ?? [],
        unaffiliated: m.unaffiliated,
        aliases: [],
        district: null,
        factionId: m.faction_id ?? null,
        factionName:
          data.factions.get(m.faction_id ?? "")?.display_name ?? null,
        committees: [],
        termCount: null,
        officialProfileUrl: m.official_profile_url ?? null,
        externalLinks: {},
        isActive: m.is_active,
        questions: [],
        committeesActivity: [],
        reportFeeds: [],
      }) satisfies CouncilMemberDetail & {
        committeeNames: string[];
        unaffiliated?: boolean;
      }
  );
  const bills = data.bills.map((b) => {
    const texts = data.contents
      .filter((c) => c.bill_id === b.id)
      .map(({ duplicate_review: _review, ...c }) => ({ ...dates, ...c }));
    const normal =
      texts.find((c) => c.difficulty_level === "normal") ?? texts[0];
    const hard = texts.find((c) => c.difficulty_level === "hard");
    const tag = { id: "all", label: "議案" };
    return {
      ...dates,
      ...b,
      committee_id: null,
      discussion_summary: b.discussion_summary ?? null,
      pdf_url: b.pdf_url ?? null,
      publish_status_order: null,
      published_at: b.published_at ?? null,
      share_thumbnail_url: null,
      status_note: null,
      status_order: null,
      thumbnail_url: b.thumbnail_url ?? null,
      tags: [tag],
      bill_content: normal,
      hard_content: hard,
      faction_stances: data.factionVotes
        .filter((v) => v.bill_id === b.id)
        .map((v, i) => {
          const name = data.factions.get(v.faction_id)?.display_name ?? "";
          return {
            id: v.id,
            stance: v.type,
            comment: null,
            faction: {
              id: v.faction_id,
              name,
              display_name: name,
              sort_order: i,
            },
          };
        }),
      member_stances: data.memberVotes
        .filter((v) => v.bill_id === b.id)
        .map((v) => {
          const member = members.find((m) => m.id === v.member_id);
          if (!member) throw new Error(v.member_id);
          return {
            id: v.id,
            stance: v.stance,
            comment: null,
            member: {
              id: member.id,
              slug: member.isActive ? member.slug : "",
              name: member.name,
              district: null,
              factionName: member.isActive ? member.factionName : null,
            },
          };
        }),
    } satisfies BillWithContent & { hard_content?: typeof normal };
  });
  for (const list of [sessions, members]) {
    if (new Set(list.map((x) => x.slug.toLowerCase())).size !== list.length)
      throw new Error("slug 重複");
  }
  const currentSession = sessions.find((s) => s.is_active) ?? null;
  const activeBills = bills.filter(
    (b) => b.council_session_id === currentSession?.id
  );
  const hero = {
    today,
    currentSession,
    nextSession: sessions.filter((s) => s.start_date > today).at(-1) ?? null,
    latestConference: null,
    recentConferences: [],
    inSessionCounts: currentSession
      ? {
          deliberatingBills: summarizeBillStatuses(
            activeBills.map((b) => ({
              status: b.status,
              publishStatus: b.publish_status,
            }))
          ).deliberatingCount,
          questioners: new Set(
            questions
              .filter((q) => q.council_session_id === currentSession.id)
              .map((q) => q.questioner_name)
          ).size,
        }
      : null,
  };
  const summary = summarizeBillStatuses(
    bills
      .filter(
        (b) => b.council_session_id === sessions.find((s) => s.hasBills)?.id
      )
      .map((b) => ({ status: b.status, publishStatus: b.publish_status }))
  );
  return {
    summary,
    sessions,
    bills,
    questions,
    meetings,
    archives: buildArchives(meetings),
    members: members.filter((m) => m.isActive),
    recordings: data.flash.map(({ id, date, title, memberIds, sessionId }) => ({
      id,
      date,
      title,
      memberIds: memberIds ?? [],
      sessionId,
    })),
    hero,
  };
}
export type PublicData = ReturnType<typeof adapt>;
