import type { buildPortal } from "./portal";
export type Portal = ReturnType<typeof buildPortal>;
export type Period = Portal["sessions"][number];
export function latestFlash(
  days: Portal["config"]["flash"],
  sessionId?: string
) {
  return sessionId ? days.find((day) => day.sessionId === sessionId) : days[0];
}
export type Card = Portal["bills"][number];
export function category(b: Pick<Card, "name" | "status">) {
  if (b.status === "reported") return "報告";
  if (/予算|決算/.test(b.name)) return "予算・決算";
  if (/条例/.test(b.name)) return "条例";
  if (/契約|財産|指定管理者/.test(b.name)) return "契約・財産";
  if (/選任|任命|委員の推薦/.test(b.name)) return "人事";
  return "その他";
}
export function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86400000;
}
export function periodFor(sessions: Period[], today: string) {
  return (
    sessions.find((s) => s.start <= today && today <= (s.end ?? s.start)) ??
    sessions.find((s) => s.start <= today) ??
    sessions.at(-1)
  );
}
export function searchCards(
  bills: Card[],
  sessionId: string | undefined,
  query: string,
  filter: string
) {
  const norm = (s: string) =>
    s.normalize("NFKC").toLowerCase().replace(/\s/g, "");
  const q = norm(query);
  return bills.filter(
    (b) =>
      (!sessionId || b.sessionId === sessionId) &&
      (filter === "すべて" || category(b) === filter) &&
      (!q || norm([b.title, b.name, b.number, b.summary].join(" ")).includes(q))
  );
}
