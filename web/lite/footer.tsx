import { type Council, municipality } from "./data";

type Props = { site: Council["site"]; base: string };

export function LiteFooter({ site, base }: Props) {
  const city = municipality(site);
  const council = city + "議会";
  return (
    <footer className="lite-footer">
      <div className="lf-wrap">
        <div className="lf-copy">
          <h2>{site.name}について</h2>
          <p>
            {council}
            の公開資料をもとに、議案や質問・答弁を紹介する非公式サイトです。
          </p>
          <p>
            <strong>
              これは政党チームみらいが運営しているものではありません
            </strong>
          </p>
          <p>
            {site.usesAI && "要約にはAIを活用しています。"}
            掲載内容の正確性・完全性・最新性は保証していません。正確な内容は公式の原資料をご確認ください。
          </p>
          {site.operatorDisclosure && <p>{site.operatorDisclosure}</p>}
        </div>
        <nav aria-label="関連サイトとご案内" className="lf-links">
          <div>
            <h3>関連サイト</h3>
            {site.councilUrl && (
              <a href={site.councilUrl}>{council} 公式サイト</a>
            )}
            <a href="https://gikai.team-mir.ai/">みらい議会（国会版）</a>
            {site.contactUrl && <a href={site.contactUrl}>お問い合わせ</a>}
          </div>
          <div>
            <h3>ご利用案内</h3>
            <a href={base + "/faq/"}>よくある質問</a>
            <a href={base + "/terms/"}>利用規約</a>
            <a href={base + "/privacy/"}>プライバシーポリシー</a>
          </div>
        </nav>
        <div className="lf-meta">
          <div>
            運営　{site.operator}　<span>更新日 {site.updated}</span>
            {site.sample && "　架空のサンプル"}
            {site.preparing && "　準備中"}
          </div>
          <div className="lf-code">
            <a href={site.sourceCodeUrl}>ソースコード（Lite）</a>
            {site.dataSourceUrl && (
              <a href={site.dataSourceUrl}>{city || "自治体"}のデータ</a>
            )}
            <a href="https://github.com/team-mirai/mirai-gikai">派生元</a>
            <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
