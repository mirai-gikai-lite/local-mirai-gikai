import { getCardStatusLabel } from "../src/features/bills/shared/utils/bill-status";
import { assignCategory } from "../src/features/general-questions/shared/utils/build-topic-groups";
import { firstAskedTopic } from "../src/features/general-questions/shared/utils/question-preview";
import type { PublicData } from "./adapter";
import { type Council, municipality } from "./data";

export function buildPortal(
  data: Council,
  model: PublicData,
  base: string,
  level: "normal" | "hard",
  dual: boolean,
  logo: string,
  hero: boolean
) {
  const { site } = data;
  const sessions = model.sessions.map((s) => {
    const questions = model.questions.filter(
      (q) => q.council_session_id === s.id
    );
    const first = questions.find(firstAskedTopic);
    const preview = first && firstAskedTopic(first);
    const stories = questions
      .flatMap((q) => {
        const topic = q.topics.find(
          (t) =>
            !t.outcome && (t.answer_summary.trim() || t.question_summary.trim())
        );
        if (!topic) return [];
        return [
          {
            href:
              base +
              "/questions/" +
              q.id +
              "/#topic-" +
              (q.topics.indexOf(topic) + 1),
            title: topic.title,
            author: q.questioner_name,
            label: assignCategory(topic.title).label,
            text: (
              topic.answer_summary.trim() || topic.question_summary.trim()
            ).slice(0, 150),
          },
        ];
      })
      .slice(0, 3);
    // With no closing date, only include meetings through the last confirmed event.
    const through =
      s.end_date ??
      (s.schedule ?? []).reduce((last, e) => {
        const end = e.end ?? e.start;
        return end > last ? end : last;
      }, s.start_date);
    const committees = model.meetings
      .filter((m) => s.start_date <= m.meetingDate && m.meetingDate <= through)
      .map((m) => ({
        name: m.committeeName,
        date: m.meetingDate,
        href: base + "/committees/" + m.committeeSlug + "/" + m.id + "/",
      }));
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      start: s.start_date,
      end: s.end_date,
      url: s.council_url,
      events: s.schedule ?? [],
      scheduleUrl: s.scheduleUrl ?? null,
      committees,
      stories,
      bills: model.bills.filter((b) => b.council_session_id === s.id).length,
      questions: questions.length,
      first: first && preview ? { id: first.id, title: preview.title } : null,
    };
  });
  const config = {
    updated: site.updated,
    budgetSummary: data.budgets.length
      ? { year: data.budgets[0].year, total: data.budgets[0].total }
      : null,
    topics: data.themes.slice(0, 4).map(({ id, name }) => ({ id, name })),
    base,
    level,
    dual,
    logo,
    hero,
    home: site.home ?? {},
    city: municipality(site) || site.name,
    preparing: site.preparing,
    sample: site.sample,
    budget: data.budgets.length > 0,
    themes: data.themes.length > 0,
    flash: data.flash.map(({ id, date, title, sessionId }) => ({
      id,
      date,
      title,
      sessionId,
    })),
    today: model.hero.today,
  };
  const bills = model.bills.map((b) => {
    const content =
      (level === "hard" ? b.hard_content : null) ?? b.bill_content;
    const pending = ["submitted", "in_committee", "plenary_session"].includes(
      b.status
    );
    return {
      id: b.id,
      sessionId: b.council_session_id,
      number: b.bill_number,
      name: b.name,
      title: content?.title ?? b.name,
      summary: content?.summary ?? "",
      status: b.status,
      pending,
      label: pending ? "審議中" : getCardStatusLabel(b.status),
      order: b.featureOrder ?? (b.is_featured ? Number.MAX_SAFE_INTEGER : null),
      comparison: b.comparison ?? null,
    };
  });
  return { config, sessions, bills };
}
