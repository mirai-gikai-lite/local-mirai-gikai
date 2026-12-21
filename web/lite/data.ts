import { z } from "zod";
import { Constants } from "../../packages/supabase/types/supabase.types";
import { JSON_RESULTS } from "../src/features/bills/shared/types";
import { TOPIC_OUTCOMES } from "../src/features/general-questions/shared/types";

const enums = Constants.public.Enums;
const text = z.string().trim().min(1);
const httpUrl = z.url({ protocol: /^https?$/ });
const url = httpUrl.nullish();
const segment = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/);
const row = z.object({ id: segment });
const article = row.extend({
  publish_status: z.enum(enums.bill_publish_status),
});
const topic = z
  .object({
    outcome: z.enum(TOPIC_OUTCOMES).optional(),
    record_url: httpUrl.optional(),
    title: text,
    question_summary: z.string(),
    answer_summary: z.string(),
    answer_highlight: z.object({ value: text, caption: text }).optional(),
    answerer_role: z.string().nullish(),
    answerer_name: z.string().nullish(),
  })
  .refine(({ answer_summary, answer_highlight }) => {
    if (!answer_highlight) return true;
    const { value } = answer_highlight;
    const start = answer_summary.indexOf(value);
    if (start < 0 || !/[0-9０-９]/.test(value)) return false;
    // 「約120人」から「20人」など数値の一部を切り出さない。
    return (
      !/[約0-9０-９,.，．兆億万千]/.test(answer_summary.charAt(start - 1)) &&
      !/[0-9０-９兆億万千]/.test(answer_summary.charAt(start + value.length))
    );
  }, "強調する数値は答弁要約から単位・概数表現を含めて引用してください")
  .refine(
    (t) =>
      !t.outcome ||
      (!t.answer_summary.trim() &&
        !t.answerer_name?.trim() &&
        !t.answerer_role?.trim()),
    "未実施の質問に答弁や答弁者を設定できません"
  );

// Only fields used by the public renderer are retained. Never copy raw input.
export const dataset = z
  .object({
    budgets: z
      .array(
        z.strictObject({
          year: z.int().min(1900).max(9999),
          total: z.int().positive(),
          expenses: z.record(text, z.int().nonnegative()),
          note: text.optional(),
          sourceUrl: httpUrl.optional(),
        })
      )
      .default([]),
    themes: z
      .array(
        z.strictObject({
          id: segment,
          name: text,
          summary: text.optional(),
          steps: z.array(z.strictObject({ sessionId: segment, text })).min(1),
        })
      )
      .default([]),
    flash: z
      .array(
        row.extend({
          sessionId: segment,
          date: z.iso.date(),
          title: text,
          video: httpUrl,
          memberIds: z.array(segment).optional(),
          chat: z
            .array(
              z.discriminatedUnion("side", [
                z.object({ side: z.literal("sys"), text, tm: text.optional() }),
                z.object({
                  side: z.enum(["q", "a"]),
                  who: text,
                  text,
                  tm: text.optional(),
                }),
              ])
            )
            .min(1),
        })
      )
      .default([]),
    site: z.object({
      home: z
        .strictObject({
          region: text.optional(),
          caption: text.optional(),
          tagline: text.optional(),
        })
        .optional(),
      name: text,
      operator: text,
      operatorDisclosure: text.optional(),
      dataSourceUrl: url,
      usesAI: z.boolean().default(true),
      cityName: text.optional(),
      councilUrl: url,
      contactUrl: url,
      preparing: z.boolean().default(false),
      sourceCodeUrl: httpUrl,
      updated: z.iso.date(),
      sample: z.boolean().default(false),
    }),
    council_sessions: z.array(
      row.extend({
        name: text,
        slug: segment.optional(),
        start_date: z.iso.date(),
        end_date: z.iso.date().nullish(),
        council_url: url,
        scheduleUrl: url,
        schedule: z
          .array(
            z.strictObject({
              start: z.iso.date(),
              end: z.iso.date().optional(),
              label: text,
            })
          )
          .optional(),
      })
    ),
    bills: z
      .array(
        article.extend({
          council_session_id: text,
          bill_number: text,
          is_featured: z.boolean().default(false),
          featureOrder: z.int().positive().optional(),
          comparison: z
            .strictObject({
              label: text,
              before: text,
              after: text,
              badge: text,
              note: text,
            })
            .optional(),
          thumbnail_url: url,
          published_at: z.iso.datetime({ offset: true }).nullish(),
          name: text,
          status: z.enum([...enums.bill_status_enum, ...JSON_RESULTS] as const),
          pdf_url: url,
          discussion_summary: z.string().nullish(),
        })
      )
      .default([]),
    bill_contents: z
      .array(
        row.extend({
          bill_id: text,
          difficulty_level: z.enum(enums.difficulty_level_enum),
          duplicate_review: z
            .strictObject({
              other_bill_id: segment,
              summary: text,
              reason: text,
              source_url: httpUrl,
            })
            .optional(),
          title: text,
          summary: z.string(),
          content: z.string(),
        })
      )
      .default([]),
    general_questions: z
      .array(
        article.extend({
          council_session_id: text,
          questioner_name: text,
          questioner_id: segment.optional(),
          questioner_party: z.string().nullish(),
          question_type: z.enum(["general", "representative"]),
          session_day: z.int().positive(),
          question_order: z.int().nonnegative(),
          summary: z.string().nullish(),
          topics: z.array(topic),
          source_url: url,
        })
      )
      .default([]),
    factions: z.array(row.extend({ display_name: text })).default([]),
    council_members: z
      .array(
        row.extend({
          name: text,
          faction_id: text.nullish(),
          slug: segment.optional(),
          official_profile_url: url,
          name_kana: text.optional(),
          committee_names: z.array(text).optional(),
          unaffiliated: z.boolean().optional(),
          is_active: z.boolean(),
        })
      )
      .default([]),
    faction_stances: z
      .array(
        row.extend({
          bill_id: text,
          faction_id: text,
          type: z.enum(enums.stance_type_enum),
        })
      )
      .default([]),
    bill_member_stances: z
      .array(
        row.extend({
          bill_id: text,
          member_id: text,
          stance: z.enum(["for", "against", "absent", "other"]),
        })
      )
      .default([]),
    committee_meetings: z
      .array(
        article.extend({
          committee_slug: segment.optional(),
          committee_name: text,
          committee_kind: text.optional(),
          evidence: z.enum(["minutes", "video", "schedule"]).optional(),
          attendance: z
            .array(z.object({ member_id: segment, spoke: z.boolean() }))
            .optional(),
          title: text,
          meeting_date: z.iso.date(),
          summary: z.string().nullish(),
          source_url: url,
        })
      )
      .default([]),
    committee_meeting_topics: z
      .array(
        row.extend({
          meeting_id: text,
          title: text,
          summary: z.string().nullish(),
          topic_order: z.int(),
        })
      )
      .default([]),
  })
  .strict();

function index<T extends { id: string }>(rows: T[], table: string) {
  const byId = new Map<string, T>();
  for (const item of rows) {
    if (byId.has(item.id)) throw new Error(`${table}: 重複ID ${item.id}`);
    byId.set(item.id, item);
  }
  return byId;
}
function checkBillKeys<T extends { bill_id: string }>(
  rows: T[],
  field: keyof T
) {
  const seen = new Set<string>();
  for (const row of rows) {
    const key = JSON.stringify([row.bill_id, row[field]]);
    if (seen.has(key))
      throw new Error(`bill_id と ${String(field)} の重複: ${key}`);
    seen.add(key);
  }
}

export function readCouncil(input: unknown) {
  const data = dataset.parse(input);
  const { site, budgets, ...tables } = data;
  const fiscalYears = new Set<number>();
  for (const b of budgets) {
    if (fiscalYears.has(b.year)) throw new Error(`budgets: 年度重複 ${b.year}`);
    fiscalYears.add(b.year);
    if (Object.values(b.expenses).reduce((sum, n) => sum + n, 0) !== b.total)
      throw new Error(`budgets: ${b.year}年度の費目合計が総額と一致しません`);
  }
  checkBillKeys(data.bill_contents, "difficulty_level");
  checkBillKeys(data.faction_stances, "faction_id");
  checkBillKeys(data.bill_member_stances, "member_id");
  for (const [name, rows] of Object.entries(tables))
    index<{ id: string }>(rows, name);
  const sessions = index(data.council_sessions, "council_sessions");
  for (const day of data.flash) {
    if (!site.home) throw new Error("議会速報には site.home が必要です");
    const session = sessions.get(day.sessionId);
    if (
      !session ||
      day.date < session.start_date ||
      (session.end_date && day.date > session.end_date)
    )
      throw new Error(day.id + " 速報の会期または日付が不正です");
    if (day.chat.every((m) => m.side === "sys"))
      throw new Error(day.id + " 速報に発言がありません");
  }
  for (const theme of data.themes) {
    for (const step of theme.steps)
      requireId(sessions, step.sessionId, "themes.sessionId");
    theme.steps.sort((a, b) =>
      (sessions.get(b.sessionId)?.start_date ?? "").localeCompare(
        sessions.get(a.sessionId)?.start_date ?? ""
      )
    );
  }
  for (const session of sessions.values()) {
    for (const event of session.schedule ?? []) {
      const end = event.end ?? event.start;
      if (
        event.start < session.start_date ||
        end < event.start ||
        (session.end_date && end > session.end_date)
      )
        throw new Error(`${session.id}: 議会日程の範囲が不正です`);
    }
    if (session.end_date && session.end_date < session.start_date)
      throw new Error(`${session.id}: 閉会日が開会日より前です`);
  }
  const bills = index(data.bills, "bills");
  const meetings = index(data.committee_meetings, "committee_meetings");
  const factions = index(data.factions, "factions");
  const members = index(data.council_members, "council_members");
  function requireId(ref: Map<string, unknown>, id: string, key: string) {
    if (!ref.has(id)) throw new Error(`${key}: 参照先なし ${id}`);
  }
  function checkPeople(ids: string[]) {
    if (new Set(ids).size !== ids.length) throw new Error("member_id: 重複");
    for (const id of ids) requireId(members, id, "member_id");
  }
  for (const q of data.general_questions)
    if (q.questioner_id) checkPeople([q.questioner_id]);
  for (const day of data.flash) checkPeople(day.memberIds ?? []);
  for (const meeting of data.committee_meetings)
    checkPeople(meeting.attendance?.map((a) => a.member_id) ?? []);
  for (const item of [...data.bills, ...data.general_questions])
    requireId(sessions, item.council_session_id, "council_session_id");
  for (const item of [
    ...data.bill_contents,
    ...data.faction_stances,
    ...data.bill_member_stances,
  ])
    requireId(bills, item.bill_id, "bill_id");
  for (const item of data.committee_meeting_topics)
    requireId(meetings, item.meeting_id, "meeting_id");
  for (const item of [...data.council_members, ...data.faction_stances])
    if (item.faction_id) requireId(factions, item.faction_id, "faction_id");
  for (const item of data.bill_member_stances)
    requireId(members, item.member_id, "member_id");
  const published = (item: { publish_status: string }) =>
    item.publish_status === "published";
  return {
    site,
    budgets: budgets.sort((a, b) => b.year - a.year),
    themes: data.themes,
    flash: data.flash.sort((a, b) => b.date.localeCompare(a.date)),
    members,
    factions,
    sessions: data.council_sessions.sort((a, b) =>
      b.start_date.localeCompare(a.start_date)
    ),
    bills: data.bills.filter(published),
    questions: data.general_questions
      .filter(published)
      .sort(
        (a, b) =>
          a.session_day - b.session_day || a.question_order - b.question_order
      ),
    meetings: data.committee_meetings
      .filter(published)
      .sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)),
    topics: data.committee_meeting_topics.sort(
      (a, b) => a.topic_order - b.topic_order
    ),
    contents: data.bill_contents,
    factionVotes: data.faction_stances,
    memberVotes: data.bill_member_stances,
  };
}
export type Council = ReturnType<typeof readCouncil>;

export function municipality(site: Council["site"]) {
  return site.cityName ?? site.name.match(/＠([^＠]+)$/)?.[1].trim() ?? "";
}
