export type SectionLinks = {
  base: string;
  hasSessions: boolean;
  budget: boolean;
  themes: boolean;
  flashId?: string;
};
export function SectionNav({
  links,
  view,
}: {
  links: SectionLinks;
  view: "budget" | "themes" | "flash";
}) {
  const { base, budget, themes, flashId } = links;
  return (
    <nav className="section-nav" aria-label="主要メニュー">
      <a href={base + "/"}>トップ</a>
      {links.hasSessions && <a href={base + "/#years"}>会期アーカイブ</a>}
      {flashId && (
        <a
          aria-current={view === "flash" ? "location" : undefined}
          href={base + "/flash/" + flashId + "/"}
        >
          議会速報
        </a>
      )}
      {budget && (
        <a
          aria-current={view === "budget" ? "page" : undefined}
          href={base + "/budget/"}
        >
          予算の推移
        </a>
      )}
      {themes && (
        <a
          aria-current={view === "themes" ? "page" : undefined}
          href={base + "/themes/"}
        >
          テーマ別特集
        </a>
      )}
    </nav>
  );
}
