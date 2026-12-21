"use client";
import { useEffect, useState } from "react";
import type { Council } from "./data";

type Features = { base: string; budget: boolean; themes: boolean };
export function InsightsNav({ base, budget, themes }: Features) {
  if (!budget && !themes) return null;
  return (
    <nav className="li-nav" aria-label="会期をまたいで見る">
      <a href={base + "/sessions/"}>過去の会期</a>
      {budget && <a href={base + "/budget/"}>予算の推移</a>}
      {themes && <a href={base + "/themes/"}>テーマ別</a>}
    </nav>
  );
}

const amount = (v: number) => v.toLocaleString("ja-JP") + "千円";
export function compact(v: number) {
  return v < 10000
    ? amount(v)
    : (Math.round(v / 10000) / 10).toFixed(1) + "億円";
}
function change(n: number, prev?: number) {
  if (!prev) return "—";
  const rate = (n / prev - 1) * 100;
  return (rate > 0 ? "＋" : "") + rate.toFixed(1) + "%";
}
export function Budget({ budgets }: Pick<Council, "budgets">) {
  const [selected, setSelected] = useState("");
  const names = Array.from(
    new Set(budgets.flatMap((b) => Object.keys(b.expenses)))
  );
  const color = (name: string) => {
    const index = names.indexOf(name);
    const shade = `var(--li-expense-${index % 9})`;
    if (index < 9) return shade;
    const group = Math.floor(index / 9);
    return `color-mix(in srgb, ${shade} ${Math.round(100 / (1 + group * 0.55))}%, ${group % 2 ? "white" : "black"})`;
  };
  const values = budgets.map((b) =>
    selected
      ? Object.hasOwn(b.expenses, selected)
        ? b.expenses[selected]
        : undefined
      : b.total
  );
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <>
      <h1>予算の推移</h1>
      <p>一般会計の当初予算（歳出）を年度ごとに比較できます。</p>
      <section className="li-card">
        <label>
          比べる項目
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">歳出総額</option>
            {names.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <div aria-live="polite">
          {budgets.map((b, i) => {
            const prev =
              budgets[i + 1]?.year === b.year - 1 ? values[i + 1] : undefined;
            const v = values[i];
            return (
              <div className="li-bar" key={b.year}>
                <b>{b.year}年度</b>
                <div className="li-track">
                  {selected ? (
                    <span
                      style={{
                        width: ((v ?? 0) / max) * 100 + "%",
                        background: color(selected),
                      }}
                    />
                  ) : (
                    names.map((name) => {
                      if (!Object.hasOwn(b.expenses, name) || !b.expenses[name])
                        return null;
                      const n = b.expenses[name],
                        pct = (n / b.total) * 100;
                      const label =
                        name + " " + pct.toFixed(1) + "%（" + amount(n) + "）";
                      return (
                        <span
                          key={name}
                          title={label}
                          style={{ width: pct + "%", background: color(name) }}
                        >
                          {pct >= 10 && <b>{pct.toFixed(1)}%</b>}
                        </span>
                      );
                    })
                  )}
                </div>
                <strong>{v === undefined ? "記載なし" : compact(v)}</strong>
                <small>{v === undefined ? "—" : change(v, prev)}</small>
              </div>
            );
          })}
        </div>
        {!selected && (
          <div className="li-key">
            {names.map((n) => (
              <span key={n}>
                <i style={{ background: color(n) }} />
                {n}
              </span>
            ))}
          </div>
        )}
        <p>
          {selected
            ? "棒の長さは金額を表します。"
            : "各年度の総額を100%として費目の割合を表示しています。"}
          右端は前年度比です。
        </p>
      </section>
      <Breakdown budgets={budgets} color={color} />
    </>
  );
}
function Breakdown({
  budgets,
  color,
}: Pick<Council, "budgets"> & { color: (name: string) => string }) {
  return (
    <>
      <h2>年度別の内訳</h2>
      {budgets.map((b, i) => {
        const prev =
          budgets[i + 1]?.year === b.year - 1
            ? budgets[i + 1].expenses
            : undefined;
        return (
          <details key={b.year} className="li-card">
            <summary>
              {b.year}年度　{compact(b.total)}
            </summary>
            {b.note && <p>{b.note}</p>}
            <table>
              <thead>
                <tr>
                  <th>費目</th>
                  <th>金額（千円）</th>
                  <th>構成比</th>
                  <th>前年度比</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(b.expenses).map(([name, n]) => (
                  <tr key={name}>
                    <th scope="row">
                      <i style={{ background: color(name) }} />
                      {name}
                    </th>
                    <td>{n.toLocaleString("ja-JP")}</td>
                    <td>{((n / b.total) * 100).toFixed(1)}%</td>
                    <td>
                      {change(
                        n,
                        prev && Object.hasOwn(prev, name)
                          ? prev[name]
                          : undefined
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {b.sourceUrl && <a href={b.sourceUrl}>予算の原資料を見る ↗</a>}
          </details>
        );
      })}
    </>
  );
}
type Meeting = {
  id: string;
  slug: string;
  name: string;
  hasBills: boolean;
  hasQuestions: boolean;
  council_url: string | null;
};
export function Themes({
  themes,
  sessions,
  base,
  sessionPages = false,
}: Pick<Council, "themes"> & {
  sessions: Meeting[];
  base: string;
  sessionPages?: boolean;
}) {
  const [id, setId] = useState("");
  useEffect(() => {
    const sync = () => setId(window.location.hash.slice(1));
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const current = themes.find((t) => t.id === id) ?? themes[0];
  if (!current) return null;
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return (
    <>
      <h1>テーマ別に議論をたどる</h1>
      <div className="li-nav">
        {themes.map((t) => (
          <a
            key={t.id}
            href={"#" + t.id}
            aria-current={t.id === current.id ? "page" : undefined}
          >
            {t.name}
          </a>
        ))}
      </div>
      <article className="li-card">
        <h2>{current.name}</h2>
        {current.summary && <p>{current.summary}</p>}
        <ol>
          {current.steps.map((step) => {
            const s = byId.get(step.sessionId);
            if (!s) return null;
            const path = base + "/sessions/" + s.slug;
            return (
              <li key={s.id + ":" + step.text}>
                <h3>
                  {sessionPages ? <a href={path + "/"}>{s.name} →</a> : s.name}
                </h3>
                <p>{step.text}</p>
                {s.hasBills && <a href={path + "/bills/"}>議案・報告 →</a>}
                {s.hasQuestions && (
                  <a href={path + "/questions/"}>一般質問・代表質問 →</a>
                )}
                {s.council_url && <a href={s.council_url}>原資料 ↗</a>}
              </li>
            );
          })}
        </ol>
      </article>
    </>
  );
}
