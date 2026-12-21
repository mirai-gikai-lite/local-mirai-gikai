import type { Card } from "./portal-utils";
export function reviewResult(text: string | null) {
  return (
    text
      ?.match(
        /^審査結果[：:]\s*([^（(。\n]+)(?:[（(]委員会会議録[）)])?。?$/
      )?.[1]
      .trim() || "その他の議題"
  );
}
export function relatedBill(title: string, bills: Card[]) {
  const key = (v: string) =>
    v
      .normalize("NFKC")
      .replace(/\s/g, "")
      .replace(/^第(\d+)号議案/, "議案第$1号");
  const matches = bills.filter((b) => key(title) === key(b.number + b.name));
  return matches.length === 1 ? matches[0] : undefined;
}
