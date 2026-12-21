import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { municipality } from "./data";
import { createLoaders } from "./loaders";
import { buildPortal } from "./portal";
import { validateInput } from "./report";

const { data, model, inputPath } = validateInput();
const { site } = data;
const city = municipality(site);
const url = new URL(process.env.GIKAI_URL ?? "http://localhost:3000/");
const prefix = url.pathname.replace(/\/$/, "");
if (!/^https?:$/.test(url.protocol) || !/^([/][A-Za-z0-9_-]+)*$/.test(prefix))
  throw new Error("GIKAI_URL が不正です");
const root = ".lite-site";
const read = (p: string) => readFileSync(p, "utf8");
function write(path: string, value: string) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, value);
}
const dual = model.bills.some(
  (b) => b.hard_content && b.bill_content?.difficulty_level === "normal"
);
function generate(level: "normal" | "hard") {
  const base = prefix + (level === "hard" ? "/hard" : "");
  const features = {
    base,
    budget: data.budgets.length > 0,
    themes: data.themes.length > 0,
  };
  const enabled = features.budget || features.themes;
  const nav = `<InsightsNav {...${JSON.stringify(features)}} />`;
  // Stage only the public routes. The original Next project and database builds stay untouched.
  rmSync(join(root, "src"), { recursive: true, force: true });
  cpSync("src", join(root, "src"), {
    recursive: true,
    filter: (p) =>
      !/(^|[\\/])(app|__tests__|middleware.ts)([\\/]|$)|\.test\./.test(p),
  });
  rmSync(join(root, "public"), { recursive: true, force: true });
  cpSync("public", join(root, "public"), { recursive: true, force: true });
  function asset(name: string) {
    if (!site.home || !lstatSync(inputPath).isDirectory()) return;
    const file = join(inputPath, name);
    if (!existsSync(file)) return;
    if (!lstatSync(file).isFile())
      throw new Error(name + " は通常ファイルを指定してください");
    return readFileSync(file);
  }
  const logo = asset("logo.svg"),
    hero = asset("hero.webp");
  if (hero) writeFileSync(join(root, "public", "hero.webp"), hero);
  const portal = site.home
    ? buildPortal(
        data,
        model,
        base,
        level,
        dual,
        logo ? "data:image/svg+xml;base64," + logo.toString("base64") : "",
        !!hero
      )
    : null;
  const overview = portal
    ? JSON.stringify({ config: portal.config, sessions: portal.sessions })
    : "";
  cpSync("postcss.config.mjs", join(root, "postcss.config.mjs"));
  write(
    "tsconfig.json",
    JSON.stringify({
      include: ["src/app/**/*.tsx"],
      compilerOptions: {
        strict: true,
        skipLibCheck: true,
        esModuleInterop: true,
        target: "ES2019",
        paths: { "@/*": ["./src/*"] },
        jsx: "react-jsx",
        moduleResolution: "bundler",
        module: "esnext",
        resolveJsonModule: true,
      },
    })
  );
  write(
    "next.config.mjs",
    `export default {output:"export",basePath:${JSON.stringify(base)},trailingSlash:true,images:{unoptimized:true},experimental:{cpus:3},}`
  );
  write(
    "src/app/globals.css",
    read("src/app/globals.css").replace(
      "../../node_modules",
      "../../../node_modules"
    ) +
      '\n@source "../";\n' +
      read("lite/footer.css") +
      (enabled ? "\n" + read("lite/insights.css") : "") +
      (portal
        ? "\n" +
          read("lite/portal.css") +
          "\n" +
          read("lite/archive.css") +
          "\n" +
          read("lite/directory.css") +
          "\n" +
          read("lite/news-home.css")
        : "") +
      (data.flash.length ? "\n" + read("lite/flash.css") : "") +
      (enabled || data.flash.length ? "\n" + read("lite/reader.css") : "") +
      "\n" +
      read("lite/support.css")
  );
  write(
    "src/app/layout.tsx",
    'import { LiteFooter } from "../../../lite/footer";\n' +
      read("src/app/layout.tsx")
        .replace(
          "</body>",
          () =>
            `<LiteFooter site={${JSON.stringify(site)}} base={${JSON.stringify(base)}} /></body>`
        )
        .replace('url: "/ogp.jpg"', `url: "${base}/ogp.jpg"`)
        .replace('manifest: "/manifest.json",', "")
        .replaceAll(
          "index: true,",
          `index: ${!site.sample && !site.preparing},`
        )
  );
  write(
    "src/app/(main)/layout.tsx",
    read("src/app/(main)/layout.tsx")
      .replace("<Footer />", "")
      .replace("<SpeedInsights />", "")
      .replace(
        '<GoogleAnalytics gaId={env.analytics.gaTrackingId ?? ""} />',
        ""
      )
  );
  // The Lite footer already covers sources, accuracy and FAQ on every route.
  write(
    "src/features/bills/client/components/bill-detail/bill-disclaimer.tsx",
    "export function BillDisclaimer(){return null}"
  );
  const { sessions, bills, questions, meetings, members, archives } = model;
  if (portal) {
    const file = "src/app/(main)/layout.tsx";
    const header = {
      config: portal.config,
      sessions: portal.sessions.map(({ id, slug, name, bills, questions }) => ({
        id,
        slug,
        name,
        bills,
        questions,
      })),
    };
    write(
      file,
      'import {PortalHeader} from "../../../../lite/portal-header";\n' +
        read(join(root, file))
          .replace('import { Header } from "@/components/header";', "")
          .replace(
            "<Header />",
            () => `<PortalHeader {...${JSON.stringify(header)}}/>`
          )
    );
    const layout = "src/components/layouts/main-layout.tsx";
    write(
      layout,
      read(layout).replace(
        "if (isWide) {",
        `if(pathname==="/"||/^\\/(faq|terms|privacy|members(?:\\/[^/]+)?|sessions|committees(?:\\/[^/]+)?|budget|themes|flash\\/[^/]+|sessions\\/[^/]+(?:\\/(?:bills|questions))?|(?:bills|questions)(?:\\/[^/]+)?|committees\\/[^/]+\\/[^/]+)\\/?$/.test(pathname)){
      return <div style={{paddingTop:96}}>{children}</div>;
    }
    if (isWide) {`
      )
    );
    if (data.flash.length) {
      const props = {
        base,
        days: portal.config.flash,
        links: {
          ...features,
          hasSessions: sessions.length > 0,
          flashId: portal.config.flash[0].id,
        },
      };
      write(
        "src/app/(main)/flash/[id]/page.tsx",
        `
import {Flash} from "../../../../../../lite/flash";
import {notFound} from "next/navigation";
import type {Council} from "../../../../../../lite/data";
const days:Council["flash"] = ${JSON.stringify(data.flash)};
export function generateStaticParams(){return days.map(({id})=>({id}))}
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const day=days.find(d=>d.id===id);
 if(!day)notFound();
 return <Flash key={id} day={day} {...${JSON.stringify(props)}}/>;
}`
      );
    }
    write(
      "src/archive.ts",
      `
import {archivePage} from "../../lite/archive";
import type {PublicData} from "../../lite/adapter";
import payload from "./public-data.json";
import portal from "./portal.json";
import type {Portal} from "../../lite/portal-utils";
export const renderArchive = (view:Parameters<typeof archivePage>[2],params:Parameters<typeof archivePage>[3])=>
 archivePage(payload as unknown as PublicData,portal as unknown as Portal,view,params);`
    );
    write("src/portal.json", JSON.stringify(portal));
  }
  function insightPage(
    route: string,
    title: string,
    component: string,
    props: object
  ) {
    const file = `src/app/(main)/${route}/page.tsx`;
    if (portal) {
      write(
        file,
        `
import {${component}} from "../../../../../lite/insights";
import {PortalHome} from "../../../../../lite/portal-home";
export const metadata={title:${JSON.stringify(title + " | " + site.name)}};
export default function Page(){return <PortalHome {...${overview}} view="${route}"><${component} {...${JSON.stringify(props)}} /></PortalHome>}`
      );
      return;
    }
    write(
      file,
      `
import { InsightsNav, ${component} } from "../../../../../lite/insights";
export const metadata={title:${JSON.stringify(title + " | " + site.name)}};
export default function Page(){return <div className="li-page">
<a href="${base}/">← トップに戻る</a>
${nav}
<${component} {...${JSON.stringify(props)}} />
</div>}`
    );
  }
  if (features.budget)
    insightPage("budget", "予算の推移", "Budget", { budgets: data.budgets });
  if (features.themes)
    insightPage("themes", "テーマ別", "Themes", {
      sessionPages: !!portal,
      themes: data.themes,
      base,
      sessions: sessions.map(
        ({ id, name, slug, hasBills, hasQuestions, council_url }) => ({
          id,
          name,
          slug,
          hasBills,
          hasQuestions,
          council_url,
        })
      ),
    });
  // Only the static site uses the read-only notices, never the DB service policies.
  for (const route of ["faq", "terms", "privacy"]) {
    write(
      `src/app/(main)/${route}/page.tsx`,
      `
import { SupportPage, titles } from "../../../../../lite/support";
import { siteConfig } from "@/config/site.config";
${route === "faq" ? 'import { faqs } from "@/features/faq/faq-items";' : ""}
export const metadata = {
 title: titles.${route} + " | " + siteConfig.siteName,
 ${route === "faq" ? 'description: siteConfig.siteName + "に関するよくあるご質問",' : ""}
};
export default function Page(){
 return <SupportPage view="${route}" base={${JSON.stringify(base)}} operator={siteConfig.operator} siteName={siteConfig.siteName}
 ${route === "faq" ? "items={faqs.filter(item => !item.requiresChat)}" : ""} />;
}`
    );
  }
  const slugs = sessions.map(({ slug }) => ({ slug }));
  const archiveViews: Record<string, string> = {
    members: "people",
    "members/[slug]": "profile",
    committees: "archive",
    "committees/[slug]": "history",
    sessions: "years",
    "sessions/[slug]": "session",
    "sessions/[slug]/bills": "bills",
    "sessions/[slug]/questions": "questions",
    "bills/[id]": "bill",
    "questions/[id]": "question",
    "committees/[slug]/[meetingId]": "meeting",
  };
  const routes: Record<string, object[] | null> = {
    ...(portal ? { "sessions/[slug]": slugs } : {}),
    "": null,
    bills: null,
    questions: null,
    committees: null,
    sessions: null,
    members: null,

    "bills/[id]": bills.map(({ id }) => ({ id })),
    "questions/[id]": questions.map(({ id }) => ({ id })),
    "members/[slug]": members.map(({ slug }) => ({ slug })),
    "committees/[slug]": archives.map(({ slug }) => ({ slug })),
    "committees/[slug]/[meetingId]": meetings.map((m) => ({
      slug: m.committeeSlug,
      meetingId: m.id,
    })),
    "sessions/[slug]/bills": slugs,
    "sessions/[slug]/questions": slugs,
  };
  for (const [route, params] of Object.entries(routes)) {
    if (params && !params.length) continue;
    const file = join("src/app/(main)", route, "page.tsx");
    if (!route && portal) {
      write(
        file,
        `import {PortalHome} from "../../../../lite/portal-home";
export default function Page(){return <PortalHome {...${JSON.stringify(portal)}}/>}`
      );
      continue;
    }
    if (portal && archiveViews[route]) {
      write(
        file,
        `
import {renderArchive} from "@/archive";
type Props={params:Promise<Record<string,string>>};
${params ? `export function generateStaticParams(){return ${JSON.stringify(params)}}` : ""}
const render=async({params}:Props)=>renderArchive("${archiveViews[route]}",await params);
export async function generateMetadata(props:Props){return {title:(await render(props)).title+" | "+${JSON.stringify(site.name)}}}
export default async function Page(props:Props){return (await render(props)).body}`
      );
      continue;
    }
    let page = read(file)
      .replace('new URL("/ogp.jpg",', `new URL("${base}/ogp.jpg",`)
      .replace('export const dynamic = "force-dynamic";', "");
    if (!route)
      page = page.replace(
        "<BillsSessionProgressCard",
        "<BillsSessionProgressCard preparing={heroData.preparing}"
      );
    if (!route && enabled) {
      page =
        'import {InsightsNav} from "../../../../lite/insights";\n' +
        page
          .replace("{hasArchiveBand && (", () => nav + "\n{hasArchiveBand && (")
          .replace("<ArchiveHomeView", () => nav + "\n<ArchiveHomeView");
    }
    if (params)
      page +=
        "\nexport function generateStaticParams(){return " +
        JSON.stringify(params) +
        ";}";
    const latest = sessions.find((s) =>
      route === "bills"
        ? s.hasBills
        : route === "questions"
          ? s.hasQuestions
          : false
    );
    if (latest)
      page = `import Page from "@/app/(main)/sessions/[slug]/${route}/page";
 export default function Latest(){return <Page params={Promise.resolve({slug:${JSON.stringify(latest.slug)}})}/>}`;
    write(file, page);
  }
  const config = {
    siteName: site.name,
    cityName: city,
    residentTerm: /[市町村区県]$/.test(city) ? city.slice(-1) + "民" : "住民",
    councilName: city + "議会",
    siteDescription: city + "議会の議案と質問・答弁を紹介する非公式サイトです",
    keywords: [city, site.name],
    twitterHashtag: "みらい議会" + city,
    councilBaseUrl: site.councilUrl ?? "",
    councilBillsDetailUrl: site.councilUrl ?? "",
    sourceCodeUrl: site.sourceCodeUrl,
    operator: {
      name: site.operator,
      contactUrl: site.contactUrl ?? site.sourceCodeUrl,
      disclosure: [
        site.sample ? "動作確認用の架空データです" : "",
        site.preparing ? "データ準備中" : "",
        site.operator,
        "更新日 " + site.updated,
      ]
        .filter(Boolean)
        .join("　"),
    },
    externalLinks: { report: site.contactUrl ?? "" },
    features: {
      aiSummaries: site.usesAI,
      aiChat: false,
      aiInterview: false,
      pressConferences: false,
      search: false,
    },
  };
  write(
    "src/config/site.config.ts",
    `
import { siteConfig as defaults } from "../../../src/config/site.config";
const custom = ${JSON.stringify(config)};
export const siteConfig = {
 ...defaults,...custom,
 operator:{...defaults.operator,...custom.operator},
 features:{...defaults.features,...custom.features},
 externalLinks:{...defaults.externalLinks,...custom.externalLinks}
};`
  );
  write(
    "src/lib/utils/url.ts",
    `export async function getOrigin(){return ${JSON.stringify(url.origin + base)}}`
  );
  write(
    "src/public-data.json",
    JSON.stringify({
      ...model,
      bills: bills.map(({ hard_content, ...bill }) => ({
        ...bill,
        bill_content:
          level === "hard"
            ? (hard_content ?? bill.bill_content)
            : bill.bill_content,
      })),
    })
  );
  write(
    "src/loaders.ts",
    read("lite/loaders.ts").replace('"./adapter"', '"../../lite/adapter"') +
      `
import payload from "./public-data.json";
export const loaders=createLoaders(payload as unknown as PublicData,"${level}");`
  );
  for (const name of Object.keys(createLoaders(model))) {
    const filename =
      name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) + ".ts";
    const paths = readdirSync("src/features")
      .map((f) => "src/features/" + f + "/server/loaders/" + filename)
      .filter((p) => existsSync(p));
    if (paths.length !== 1) throw new Error(filename);
    const types =
      name === "loadTopHeroData"
        ? "export type InSessionCounts = {deliberatingBills:number;questioners:number};"
        : "";
    write(
      paths[0],
      `${types}import {loaders} from "@/loaders";export const ${name}=loaders.${name};`
    );
  }
  write(
    "src/features/interview-report/server/components/bill-interview-opinions-section.tsx",
    "export function BillInterviewOpinionsSection(_props:Record<string,unknown>){return null}"
  );
  if (dual) {
    write(
      "src/features/bill-difficulty/server/actions/set-difficulty-level.ts",
      `
 export async function setDifficultyLevel(level:"normal"|"hard"){
 const url=new URL(window.location.href);
 url.pathname=${JSON.stringify(prefix)}+(level==="hard"?"/hard":"")+url.pathname.slice(${base.length});
 url.searchParams.delete("difficulty");
 window.location.replace(url.toString());
 }`
    );
  } else {
    write(
      "src/components/layouts/desktop-menu/difficulty-toggle.tsx",
      "export function DesktopMenuDifficultyToggle(){return null}"
    );
    write(
      "src/features/bill-difficulty/client/components/difficulty-selector.tsx",
      "export function DifficultySelector(_props:Record<string,unknown>){return null}"
    );
    write(
      "src/features/bills/server/components/bill-detail/difficulty-info-card.tsx",
      "export function DifficultyInfoCard(){return null}"
    );
  }
  // Next Link adds basePath itself. Public images and ordinary anchors do not.
  for (const f of readdirSync(join(root, "src"), {
    recursive: true,
    encoding: "utf8",
  })) {
    if (!f.endsWith(".tsx")) continue;
    const path = join("src", f);
    const code = read(join(root, path));
    const updated = code
      .replace(
        /(["'`])\/(icons|img|images|illustrations)\//g,
        "$1" + base + "/$2/"
      )
      .replace('href="/faq"', `href="${base}/faq/"`);
    if (updated !== code) write(path, updated);
  }
  execFileSync(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "build", root],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_PUBLIC_GIKAI_STATIC: "1",
        NEXT_PUBLIC_WEB_URL: url.origin + base,
        NEXT_PUBLIC_SUPABASE_URL: "https://offline.invalid",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "offline",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    }
  );
  const dest = level === "hard" ? "out-json/hard" : "out-json";
  const out = join(root, "out");
  const home = read(join(out, "index.html"));
  if (portal) {
    if (
      !home.includes("lp-home") ||
      !home.includes("文字を大きく") ||
      !home.includes("ふりがな")
    )
      throw new Error("自治体トップの生成を確認してください");
    for (const s of sessions)
      if (!existsSync(join(out, "sessions", s.slug, "index.html")))
        throw new Error(s.slug + " の会期ページがありません");
  }
  for (const route of ["budget", "themes"] as const) {
    if (
      features[route] !== existsSync(join(out, route, "index.html")) ||
      features[route] !== home.includes(`href="${base}/${route}/"`)
    )
      throw new Error(`${route} の公開設定と出力が一致しません`);
  }
  for (const file of readdirSync(out, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".html")) continue;
    const html = read(join(out, file));
    if (
      html.split("<footer").length !== 2 ||
      !html.includes(
        "これは政党チームみらいが運営しているものではありません"
      ) ||
      !html.includes("ソースコード（Lite）")
    )
      throw new Error(`${file} の共通フッターを確認してください`);
  }
  rmSync(dest, { recursive: true, force: true });
  cpSync(out, dest, { recursive: true });
}
generate("normal");
writeFileSync("out-json/.nojekyll", "");
if (dual) generate("hard");
