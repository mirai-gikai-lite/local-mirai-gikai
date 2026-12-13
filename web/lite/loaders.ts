import type { PublicData } from "./adapter";

// Same read interface as the database-backed server loaders.
export function createLoaders(
  data: PublicData,
  level: "normal" | "hard" = "normal"
) {
  const { sessions, bills, questions, meetings, members, archives, hero } =
    data;
  const withBills = sessions.filter((s) => s.hasBills);
  const latest = withBills[0];
  const previous = withBills[1];
  const questionSession = sessions.find((s) => s.hasQuestions);
  const sessionBills = (id?: string) =>
    bills.filter((b) => b.council_session_id === id);
  const sessionQuestions = (id?: string) =>
    questions.filter((q) => q.council_session_id === id);
  const recent = sessionBills(latest?.id);
  const previousBills = sessionBills(previous?.id);
  return {
    getAllCouncilSessions: async () => sessions,
    getAllPastSessions: async () =>
      sessions.filter((s) => s.start_date <= hero.today),
    getCouncilSessionById: async (id: string) =>
      sessions.find((s) => s.id === id) ?? null,
    getCouncilSessionBySlug: async (slug: string) =>
      sessions.find((s) => s.slug === slug) ?? null,
    getCurrentCouncilSession: async (_date: Date) => hero.currentSession,
    loadTopHeroData: async () => ({
      ...hero,
      preparing: sessions.length === 0,
    }),
    loadTopSectionsData: async () => ({
      sessionSlots: [],
      isBillSessionInSession: !!hero.currentSession,
      billsSessionSlug: latest?.slug ?? null,
      billSummary: data.summary,
      committeeMeetings: meetings.slice(0, 4),
      questions: sessionQuestions(questionSession?.id).slice(0, 3),
      questionSessionName: questionSession?.name ?? null,
    }),
    loadHomeData: async () => ({
      featuredBills: recent.filter((b) => b.is_featured),
      billsByTag: recent.length
        ? [{ tag: { id: "all", label: "議案", priority: 0 }, bills: recent }]
        : [],
      activeSessionSlug: latest?.slug ?? null,
      previousSessionData: previous
        ? {
            session: previous,
            bills: previousBills,
            totalBillCount: previousBills.length,
          }
        : null,
    }),
    getLatestSessionWithBills: async () => latest?.slug ?? null,
    getBillsByCouncilSession: async (id: string) => sessionBills(id),
    getComingSoonBillsBySession: async (_id: string) => [],
    getBillById: async (id: string) => bills.find((b) => b.id === id) ?? null,
    getLatestSessionWithQuestions: async () => questionSession?.slug ?? null,
    getGeneralQuestionsBySession: async (id: string) => sessionQuestions(id),
    getGeneralQuestionById: async (id: string) =>
      questions.find((q) => q.id === id) ?? null,
    getCommitteeArchives: async () => ({ archives, meetings }),
    getCommitteeMeetingsBySlug: async (slug: string) =>
      meetings.filter((m) => m.committeeSlug === slug),
    getCommitteeMeeting: async (id: string) =>
      meetings.find((m) => m.id === id) ?? null,
    getMembers: async () => members.filter((m) => m.isActive),
    getMemberDetail: async (slug: string) =>
      members.find((m) => m.slug === slug) ?? null,
    getDifficultyLevel: async () => level,
    getInterviewConfig: async (_id: string) => null,
    getPublicReportsByBillId: async (_id: string) => ({
      totalCount: 0,
      reports: [],
    }),
  };
}
