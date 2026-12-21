# JSONで地方議会を公開する

初めて自治体版を作る場合は [Muse・AI用の初回指示書](../../AI_START.md) から始めてください。

[入力例](example.json) をコピーし、自治体ごとの UTF-8 JSON を用意します。
GIKAI_JSON にリポジトリのルートからの相対パスか絶対パスを設定し、ルートで
`pnpm build:json` を実行します。未指定なら停止します。別リポジトリから取得したファイルも指定できます。
成功した場合だけ、専用の空の作業環境で生成した `web/out-json/` を Pages の公開対象にしてください。
GIKAI_URL は公開URLです。例として `https://mirai-gikai-saitama.github.io/soka/` を指定すると、Next.js の basePath は /soka になります。省略時は http://localhost:3000/ です。file:// から直接開かずHTTPで確認してください。更新時は再ビルドが必要です。会期の進捗はビルド日の日本時間で計算します。

## 自治体トップと会期別ページ（任意）

分割形式の site.json（単一形式では site）に `"home": {}` を追加すると、自治体トップ、年別メニュー、各会期のページ、ふりがな・文字拡大付きヘッダーを使えます。home の指定を外して再ビルドすると従来の表示に戻ります。

下記は site.json に追加する項目の例です。自治体名には既存の cityName を使います。

```json
{
  "home": {
    "region": "見本県",
    "caption": "市内の風景（イメージ）",
    "tagline": "まちの議案と議員の質問を、わかりやすく。"
  }
}
```

分割形式では site.json と同じ場所に `hero.webp`（横長の背景）と `logo.svg`（正方形に近いロゴ）を任意で置きます。画像の利用条件を確認してください。背景がない場合は単色になり、ロゴがない場合は文字だけになります。画像だけの更新でも公開する場合は、Actions の paths に両ファイルを含めてください。

### 会期の更新

- 開会日と閉会日は session の start_date と end_date から取得し、日本時間で進捗を更新します。各会期の URL は `sessions/{slug}/` です。slug がなければ id を使います。
- 議会日程の詳細は session に任意で `"scheduleUrl": "https://example.org/calendar"` と `"schedule": [{"start":"2026-12-10","end":"2026-12-11","label":"一般質問"}]` を追加します。単日の end は省略できます。会期外の日付は入力エラーになります。省略時は開会日と閉会日を表示します。
- 公開中の議案・報告を対象に、今会期と全会期を切り替えて検索できます。分類は報告の状態と議案名に基づく簡易分類です。委員会は開催日が会期に含まれるものを表示します。
- 注目議案は bills の対象項目に `"featureOrder": 1` のような正の整数を指定します。数字の小さい順で、既存の is_featured が true の議案はその後に続きます。注目議案がない場合は通常の一覧を表示します。
- 新旧の比較を載せる場合は、対象議案に次のような comparison を追加します。議決後に表現と適用日を再確認してください。

```json
{
  "comparison": {
    "label": "使用料の例",
    "before": "100円",
    "after": "150円",
    "badge": "改定案",
    "note": "架空の例です。"
  }
}
```

## 録画からの議会速報（任意）

自治体トップを有効にした自治体では、`site.json` と同じ場所に `flash.json` を置くと、トップと対象会期に速報の入口が表示されます。単一ファイルの場合は `flash` キーに同じ配列を入れます。省略または空配列の場合は速報ページを生成しません。

```json
[
  {
    "id": "2026-12-08",
    "date": "2026-12-08",
    "sessionId": "s1",
    "title": "総務委員会",
    "video": "https://example.org/recordings/1",
    "chat": [
      {"side":"sys","text":"図書館の開館時間について"},
      {"side":"q","who":"田中委員","tm":"録画0:12頃","text":"開館時間の延長について質問した。"},
      {"side":"a","who":"図書館長","tm":"録画0:13頃","text":"利用状況を調べて検討すると答えた。"}
    ]
  }
]
```

会議ごとに一意のIDを付けます。会期内の開催日、公開録画URL、発言順を確認してください。議員側は `q`、行政側は `a`、議題や進行、収録できなかった箇所は `sys` とします。発言時刻は録画の経過時間が分かる場合のみ記載します。速報はAIによる要旨として表示され、正式な質問・議決の件数に加算されません。会議録を確認して正式版へ移す際には該当会議を配列から削除できます。

## 予算の推移とテーマ別（任意）

分割形式では site.json と同じ階層に下記のファイルを必要なものだけ置きます。
単一形式では最上位の `budgets` と `themes` に同じ配列を指定できます。
省略または空配列 `[]` の機能は、トップのリンクもページも生成しません。
更新時は再ビルドしてください。どちらも全件が公開対象です。

### budgets.json

一般会計の当初歳出予算を西暦年度ごとに1件、単位は千円で入力します。
総額と各費目の合計を照合してください。重複年度や合計の不一致はエラーです。
費目名は年度間で統一してください。未記載とゼロは区別されます。
前年度の金額が未記載またはゼロなら前年度比は「—」です。
解説 note と原資料 sourceUrl は省略できます。原資料がないときは警告します。

```json
[
  {"year":2026,"total":100000,"expenses":{"民生費":60000,"その他":40000},"note":"架空の例です。","sourceUrl":"https://example.org/budget.pdf"}
]
```

### themes.json

テーマごとに固有の id、表示名 name、1件以上の steps を設定します。
summary は任意です。各項目の sessionId は既存の会期の id に合わせます。
開催日が新しい順に表示し、公開データがある議案一覧・質問一覧へリンクします。
会期を追加しただけでは解説は増えません。内容を確認したうえで steps に追記してください。

```json
[
  {"id":"education","name":"教育","steps":[{"sessionId":"s1","text":"学校給食について質問がありました。"}]}
]
```

## 会期別に管理する場合

[分割サンプル](example-split) のように、GIKAI_JSON にディレクトリを指定します。単一ファイルの設定も引き続き使えます。

```text
data/
  site.json          # site の中身（オブジェクト）
  members.json       # council_members の配列
  factions.json      # factions の配列
  sessions/
    2026-12.json
    2026-11-rinji1.json
```

共通の3ファイルは必須です。名簿や会派がない場合は空配列 `[]` を置きます。sessions 直下には半角英数字・ハイフン・アンダースコアで命名した .json だけを置きます。準備中以外は1会期以上が必要です。

1ファイルに `session`（council_sessions の1要素）と、その会期の配列を入れます。配列は bills、bill_contents、general_questions、committee_meetings、committee_meeting_topics、faction_stances、bill_member_stances です。空の配列は省略できます。議案と質問の council_session_id は session.id と一致させ、解説・賛否・委員会の議題は同じファイル内の親を参照します。閉会中の委員会も運営者が関連する会期ファイルに収めます。ファイル名から所属や公開URLを推定しません。移行時にはIDとslugを維持してください。

自治体側の Pages ワークフローでは `GIKAI_JSON: ${{ github.workspace }}/data` を指定し、push の paths に `'data/**/*.json'` を含めてください。固定しているLiteのrefも分割対応版に更新します。切り替え前に旧形式と新形式の件数を照合してください。

## 市町村ごとのフッター設定

通常版・詳細版ともに、トップ、議案、質問、FAQなど全ページに共通のフッターが入ります。別の自治体を追加する際は、[site.json](example-split/site.json)（単一ファイルなら site）を変更します。自治体別の表示コードは不要です。

| 項目 | 入力内容 |
| --- | --- |
| name / cityName | みらい議会＠○○町 / ○○町。cityName は市・町・村を含めて指定します。 |
| councilUrl | 公式議会ページ。未指定ならリンクを省略します。 |
| operator / updated | 運営者の表示名と更新日。どちらも必須です。 |
| operatorDisclosure | 運営者の立場や関係について公開する補足文（任意）。 |
| contactUrl | 問い合わせ先。未指定ならフッターの問い合わせリンクは表示しません。 |
| sourceCodeUrl | 必須。実際に使用するLiteの公開ソース。Pagesで取得するコミットに合わせます。 |
| dataSourceUrl | 市町村別の公開データリポジトリ。別リポジトリで管理する場合は指定してください。 |
| usesAI | AI要約の注記を表示するか。従来どおり既定は true。手作業のみの場合は false。 |

党の運営ではない旨の表示と稼働版ソースへのリンクは共通です。自治体ごとのOGP、アイコン、色、運営者表記、利用規約・プライバシーポリシーは公開前に確認してください。[Forkガイドライン](../../FORK_GUIDELINES.md) も参照してください。

## 品質チェック

`pnpm build:json` は生成前に自動検証します。検証のみなら `pnpm check:json` を実行します。例としてPowerShellでは次のように試せます。

```powershell
$env:GIKAI_JSON = "web/lite/example-split"
pnpm check:json
```

- エラーで処理を停止します。例として構文・必須項目・日付形式・閉会日の逆転・不正な議決結果・重複ID・参照切れ・分割時の会期をまたぐ参照があります。
- 公開対象の警告は生成を止めません。同一会期内の番号重複、番号に数字がない場合、原典URLの未登録、解説の欠落、15文字未満の要約・定型文・同文、質問や答弁の空欄をID付きで表示します。取下げや同種議案など理由がある場合は内容を確認してください。
- GitHub Actions のジョブ概要に公開件数と先頭100行を掲載します。全件は実行ログに残ります。原典との一致や収録漏れの判断は運営者が行います。

一般質問の答弁で数値を強調する場合は、`general_questions[].topics[]` に任意で `"answer_highlight": { "value": "約120人", "caption": "説明会の参加者数（当日集計）" }` を追加します。数値は概数表現・単位ごと `answer_summary` から引用し、対象や時点も要約に合わせます。数字を含まない値や要約にない文字列はエラーになります。省略すると数値枠は表示されません。

一般質問の通告後、独立した質疑がなかったことを会議録で確認できたときだけ、`general_questions[].topics[]` に状況を記録します。

```json
{
  "title": "公園について",
  "question_summary": "前の項目で発言時間が終了し、この質問には至らなかった。",
  "answer_summary": "",
  "outcome": "time_expired",
  "record_url": "https://example.org/minutes/1"
}
```

- `withdrawn`（取り下げ）、`time_expired`（時間切れ）、`covered_elsewhere`（別の項目で質問）のいずれかを指定します。質問者が時間を理由に明示的に取り下げた場合は `withdrawn` を使います。
- 経緯と会議録へのリンクが公開されます。経緯や会議録URLの欠落は警告、答弁・答弁者との併記はエラーです。通常の質問や調査中の項目は `outcome` を省略します。未確認の答弁は空欄のまま警告を残します。

同文の要約が原典どおりで区別する必要がない場合に限り、警告対象の `bill_contents[]` に `duplicate_review` を追加できます。`other_bill_id` に警告に出た比較先ID、`summary` に確認した要約全文、`reason` に確認理由、`source_url` に根拠のURLを記録します。要約や比較先が変わると再確認を促します。確認記録は画面に表示しませんが、公開リポジトリには残ります。

通常の検証は外部通信なしで動作します。リンクの応答確認を追加する場合だけ、運営者が信頼する接続先を環境変数 `GIKAI_LINK_ORIGINS` に空白区切りで指定します（例 `https://example.org https://council.example.org`）。この設定は入力JSONから取得せず、信頼できる実行環境で `pnpm check:json` に渡してください。公開議案・質問・委員会の原典URLを重複排除し、指定したオリジンだけHEADで確認します。転送は追わず、応答が2xx以外の場合や通信失敗は要確認とします。1件5秒、全体5分で打ち切ります。HEAD非対応サイトなどもあるためリンク切れの確定判定には使えません。

## 仕組み

`build.ts` は一時ディレクトリ `.lite-site/` に通常版のページや共通コンポーネントとスタイルを展開します。`adapter.ts` が入力を表示用の型に変換し、`loaders.ts` が DB 用の取得関数に代わって配列からデータを返します。Next.js で一覧と詳細を静的出力します。normal と hard の両方がある場合、詳細版を hard/ 以下にも生成します。会期・議員は slug があれば使い、なければ id を使います。委員会の committee_slug を省略すると委員会名から固定値を生成します。

## 入力

地方版のテーブル名と列名に合わせた公開用の抜粋です。DBの完全なダンプや復元用バックアップではありません。
[検証定義](data.ts) と [地方版の型](../../packages/supabase/types/supabase.types.ts) を参照してください。

- site は name、operator、sourceCodeUrl（稼働版のソース）、updated（YYYY-MM-DD）が必須。cityName に自治体名、councilUrl に公式案内、contactUrl に問い合わせ先を設定します。架空データには sample、初期準備中には preparing を true に設定します。
- council_sessions は必須の配列。掲載する会期だけを渡します。各配列内の id は重複しない英数字始まりの文字列（英数字・ハイフン・アンダースコア、128文字以内）です。DBとの照合には元のUUIDを維持します。
- bills と general_questions は council_session_id で会期を指定します。質問の topics は質問・答弁の配列です。
- bills の status は地方版の既存値に加えて、JSON版では `certified`（認定）、`consented`（同意）、`ratified`（承認）、`advisory_response`（答申）、`withdrawn`（撤回）、`not_adopted`（不採択）を使用できます。`approved` は可決専用です。議案名から推定せず、公式の議決結果に合わせてください。これら6値はSupabaseへの直接登録には使えません。
- bill_contents、faction_stances、bill_member_stances は bill_id で議案に紐づけます。会派の type と議員の stance は異なる列です。faction_id は factions、member_id は council_members を参照します。
- committee_meetings は日付順で独立して表示します。committee_meeting_topics の meeting_id は委員会の開催IDです。
- 議案・質問・委員会は publish_status が published の行だけを表示します。draft と coming_soon、およびその解説や賛否は表示しません。名簿は is_active が true の議員のみ。過去の採決には当時の議員名も表示します。
- URLは http / https、議案の解説本文には通常版と同じMarkdownを利用できます。リンク先、内容の正しさ、公開可否は運営者が確認してください。公開リポジトリの入力自体は誰でも読めるため、非公開資料や個人情報、認証情報を入れないでください。

通常版の管理画面・AI・投稿機能は起動しません。横断検索・記者会見・逐語録は未対応です。利用規約とプライバシーポリシーの詳細は準備中と表示します。
取り込みや自動配信は別工程です。テストは `pnpm --filter web exec vitest run lite` で実行できます。

## 会期を横断する名簿と活動履歴

`site.home` のあるサイトで以下の任意項目を使用できます。

- `council_members` の `name_kana`、`committee_names`（名称の配列）、`unaffiliated`（無所属と確認した場合のみ true）は名簿掲載時点の値です。
- `general_questions[].questioner_id`、`flash[].memberIds`（録画で質問・進行を担当した議員のID配列）に議員マスタのIDを明示します。質問日は開会日を第1日とした `session_day` で表示します。
- `committee_meetings` の `committee_kind` は委員会の種別、`evidence` は minutes（会議録）、video（録画）、schedule（日程等）のいずれかです。`attendance` は会議録の出席者に限って `[{"member_id":"m1","spoke":false}]` の形式で記載します。本人の発言を確認した場合だけ true にします。
- 氏名での自動結合は行いません。改選前の記録は当時の氏名・発言と公式資料で本人を確認し、同姓同名などで区別できない場合はIDを省略します。
