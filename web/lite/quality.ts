import type { Council } from "./data";

export function inspectCouncil(data: Council) {
  const warnings: string[] = [];
  const sources = new Map<string, string>();
  function source(id: string, url?: string | null) {
    if (!url) warnings.push(`${id} 原典URLなし`);
    else if (!sources.has(url)) sources.set(url, id);
  }
  const numbers = new Map<string, string>();
  for (const day of data.flash) source(day.id, day.video);
  for (const b of data.budgets)
    source(String(b.year) + "年度予算", b.sourceUrl);
  const summaries = new Map<string, string>();
  const published = new Set(data.bills.map((b) => b.id));
  const explained = new Set<string>();
  for (const b of data.bills) {
    const number = b.bill_number.normalize("NFKC").replace(/\s/g, "");
    const key = JSON.stringify([b.council_session_id, number]);
    const previous = numbers.get(key);
    if (previous)
      warnings.push(`${b.id} 同じ会期で議案番号が重複（${previous}）`);
    else numbers.set(key, b.id);
    if (!/\d/.test(number)) warnings.push(`${b.id} 議案番号に数字なし`);
    source(b.id, b.pdf_url);
  }
  for (const c of data.contents) {
    if (!published.has(c.bill_id)) continue;
    explained.add(c.bill_id);
    const summary = c.summary.normalize("NFKC").replace(/\s/g, "");
    const id = `${c.bill_id}（${c.difficulty_level}）`;
    if (!c.content.trim()) warnings.push(`${id} 解説本文なし`);
    if (!summary) {
      warnings.push(`${id} 要約なし`);
      continue;
    }
    if (summary.length < 15 || /という内容の議案です[。.]?$/.test(summary))
      warnings.push(`${id} 短い要約または定型文`);
    const previous = summaries.get(summary);
    const review = c.duplicate_review;
    const duplicate = previous && previous !== c.bill_id;
    const confirmed =
      duplicate &&
      review &&
      review.other_bill_id === previous &&
      review.summary === c.summary.trim();
    if (duplicate && !confirmed)
      warnings.push(`${id} 他の議案と要約が同じ（${previous}）`);
    if (!previous) summaries.set(summary, c.bill_id);
    if (review) {
      source(id, review.source_url);
      if (!confirmed)
        warnings.push(
          `${id} 重複の確認記録が現在の要約または比較先と一致しません`
        );
    }
  }
  for (const b of data.bills)
    if (!explained.has(b.id)) warnings.push(`${b.id} 議案解説なし`);
  for (const q of data.questions) {
    source(q.id, q.source_url);
    if (!q.topics.length) warnings.push(`${q.id} 質問項目なし`);
    q.topics.forEach((t, i) => {
      const id = `${q.id} 項目${i + 1}`;
      if (t.record_url) source(id, t.record_url);
      if (!t.question_summary.trim()) warnings.push(`${id} 質問概要が空欄`);
      if (t.outcome) {
        if (!t.record_url)
          warnings.push(`${id} 質問状況を確認できる会議録URLなし`);
      } else if (!t.answer_summary.trim())
        warnings.push(
          `${id} 答弁が空欄（未実施の場合は状況と会議録URLを確認）`
        );
    });
  }
  for (const m of data.meetings) source(m.id, m.source_url);
  return { warnings, sources };
}
