import type { ReactNode } from "react";

export const titles = {
  faq: "よくあるご質問",
  terms: "利用規約",
  privacy: "プライバシーポリシー",
} as const;

type Question = { question: string; answer: ReactNode };

type Props = {
  base: string;
  siteName: string;
  operator: { name: string; contactUrl: string };
} & ({ view: "faq"; items: Question[] } | { view: "terms" | "privacy" });

function Questions({ items }: { items: Question[] }) {
  return (
    <div className="guide-list">
      {items.map(({ question, answer }, index) => (
        <details key={question} open={index === 0}>
          <summary>
            <b aria-hidden="true">Q.</b>
            <span>{question}</span>
            <span className="guide-icon" aria-hidden="true" />
          </summary>
          <div className="guide-answer">
            <b aria-hidden="true">A.</b>
            <div>{answer}</div>
          </div>
        </details>
      ))}
    </div>
  );
}

export function SupportPage(props: Props) {
  const { base, view, siteName, operator } = props;
  const title = titles[view];
  const contact = (
    <p className="guide-contact">
      お問い合わせは <a href={operator.contactUrl}>{operator.name}</a>{" "}
      までお願いします。
    </p>
  );
  return (
    <div className="la guide">
      <div className="guide-wrap">
        <nav aria-label="パンくず" className="guide-crumb">
          <a href={base + "/"}>ホーム</a> › ご利用案内 › {title}
        </nav>
        <div className="guide-title">
          <h1>{title}</h1>
          {view === "faq" && (
            <p>{siteName}に関するよくあるご質問をまとめています。</p>
          )}
        </div>
        <div className="guide-grid">
          <nav aria-label="ご利用案内" className="guide-nav">
            <div className="guide-label">ご利用案内</div>
            {Object.entries(titles).map(([key, name]) => (
              <a
                key={key}
                href={base + "/" + key + "/"}
                aria-current={view === key ? "page" : undefined}
              >
                {key === "faq" ? "FAQ" : name}
                <span aria-hidden="true">›</span>
              </a>
            ))}
          </nav>
          {props.view === "faq" ? (
            <div>
              <Questions items={props.items} />
              {contact}
            </div>
          ) : (
            <article className="guide-notice">
              <h2>このサイトについて</h2>
              <p>
                このサイトは議会情報の閲覧専用です。AIチャット、インタビュー、投稿機能はありません。
              </p>
              <p className="guide-pending">{title}の詳細は準備中です。</p>
              {contact}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
