"use client";
import { useEffect, useRef, useState } from "react";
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
  const latest = budgets[0];
  if (!latest) return null;
  const maximum = Math.max(...budgets.map((b) => b.total));
  return (
    <>
      <h1>予算の推移</h1>
      <p>一般会計の当初予算（歳出）を年度ごとに比較できます。</p>
      <section className="feature-panel fiscal">
        <div>
          <b>{latest.year}年度　一般会計当初予算</b>
          <strong>{compact(latest.total)}</strong>
          <span>
            前年度比　
            {change(
              latest.total,
              budgets.find((b) => b.year === latest.year - 1)?.total
            )}
          </span>
        </div>
        <section aria-label="年度別歳出総額">
          {budgets.map((b) => (
            <div className="fiscal-row" key={b.year}>
              <span>{b.year}年度</span>
              <div>
                <i style={{ width: (b.total / maximum) * 100 + "%" }} />
              </div>
              <b>{compact(b.total)}</b>
            </div>
          ))}
        </section>
      </section>
      <section className="li-card">
        <h2>{selected ? selected + "の年度別金額" : "歳出の構成比"}</h2>
        <label>
          比べる項目
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">全費目（構成比）</option>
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
                    v === undefined ? null : (
                      <span
                        style={{
                          width: (v / max) * 100 + "%",
                          background: color(selected),
                        }}
                      />
                    )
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
          増減率は前年度比です。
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
  const article = useRef<HTMLElement>(null);
  useEffect(() => {
    const sync = () => setId(window.location.hash.slice(1));
    sync();
    const switchTheme = () => {
      sync();
      if (window.matchMedia("(min-width:841px)").matches)
        article.current?.scrollIntoView();
    };
    window.addEventListener("hashchange", switchTheme);
    return () => window.removeEventListener("hashchange", switchTheme);
  }, []);
  const current = themes.find((t) => t.id === id) ?? themes[0];
  if (!current) return null;
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return (
    <>
      <h1>テーマ別特集</h1>
      <p>会期をまたいで、議案や質問の経緯をたどれます。</p>
      <div className="feature-columns">
        <nav className="theme-rail" aria-label="テーマを選ぶ">
          <select
            aria-label="テーマを選ぶ"
            value={current.id}
            onChange={(e) => {
              window.location.hash = e.target.value;
            }}
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {themes.map((t) => (
            <a
              key={t.id}
              href={"#" + t.id}
              aria-current={t.id === current.id ? "page" : undefined}
            >
              {t.name}
            </a>
          ))}
        </nav>
        <article ref={article} className="feature-main">
          <div className="feature-panel">
            <small>特集　{current.steps.length}件の記録</small>
            <h2>{current.name}</h2>
            {current.summary && <p>{current.summary}</p>}
            <b>
              {
                byId.get(current.steps[current.steps.length - 1].sessionId)
                  ?.name
              }
              {current.steps.length > 1 &&
                " 〜 " + byId.get(current.steps[0].sessionId)?.name}
            </b>
          </div>
          <ol className="timeline">
            {current.steps.map((step, index) => {
              const s = byId.get(step.sessionId);
              if (!s) return null;
              const path = base + "/sessions/" + s.slug;
              return (
                <li key={s.id + ":" + step.text}>
                  {index === 0 && <h2>直近の掲載会期</h2>}
                  {index === 1 && <h2>これまでの議論</h2>}
                  <div className="li-card">
                    <h3>
                      {sessionPages ? (
                        <a href={path + "/"}>{s.name} →</a>
                      ) : (
                        s.name
                      )}
                    </h3>
                    <p>
                      {step.text.split(/(?<=。)/u).map((sentence, i) => (
                        <span
                          // biome-ignore lint/suspicious/noArrayIndexKey: 掲載文の順序は固定
                          key={i}
                          className={
                            index === 0 &&
                            /課題として残|課題が残/.test(sentence)
                              ? "issue"
                              : undefined
                          }
                        >
                          {index === 0
                            ? sentence
                                .split(
                                  /([0-9０-９][0-9０-９,.，．兆億万千百十]*円)/u
                                )
                                .map((part, k) =>
                                  k % 2 ? (
                                    // biome-ignore lint/suspicious/noArrayIndexKey: 金額の文中位置
                                    <strong key={k}>{part}</strong>
                                  ) : (
                                    part
                                  )
                                )
                            : sentence}
                        </span>
                      ))}
                    </p>
                    {s.hasBills && <a href={path + "/bills/"}>議案・報告 →</a>}
                    {s.hasQuestions && (
                      <a href={path + "/questions/"}>一般質問・代表質問 →</a>
                    )}
                    {s.council_url && <a href={s.council_url}>原資料 ↗</a>}
                  </div>
                </li>
              );
            })}
          </ol>
        </article>
      </div>
    </>
  );
}
