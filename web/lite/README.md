# JSONで地方議会を公開する

[入力例](example.json) をコピーし、自治体ごとの UTF-8 JSON を用意します。
GIKAI_JSON にリポジトリのルートからの相対パスか絶対パスを設定し、ルートで
`pnpm build:json` を実行します。未指定なら停止します。別リポジトリから取得したファイルも指定できます。
成功した場合だけ、専用の空の作業環境で生成した `web/out-json/` を Pages の公開対象にしてください。
GIKAI_URL は公開URLです。例として `https://mirai-gikai-saitama.github.io/soka/` を指定すると、Next.js の basePath は /soka になります。省略時は http://localhost:3000/ です。file:// から直接開かずHTTPで確認してください。更新時は再ビルドが必要です。会期の進捗はビルド日の日本時間で計算します。

## 仕組み

`build.ts` は一時ディレクトリ `.lite-site/` に通常版のページや共通コンポーネントとスタイルを展開します。`adapter.ts` が入力を表示用の型に変換し、`loaders.ts` が DB 用の取得関数に代わって配列からデータを返します。Next.js で一覧と詳細を静的出力します。normal と hard の両方がある場合、詳細版を hard/ 以下にも生成します。会期・議員は slug があれば使い、なければ id を使います。委員会の committee_slug を省略すると委員会名から固定値を生成します。

## 入力

地方版のテーブル名と列名に合わせた公開用の抜粋です。DBの完全なダンプや復元用バックアップではありません。
[検証定義](data.ts) と [地方版の型](../../packages/supabase/types/supabase.types.ts) を参照してください。

- site は name、operator、sourceCodeUrl（稼働版のソース）、updated（YYYY-MM-DD）が必須。cityName に自治体名、councilUrl に公式案内、contactUrl に問い合わせ先を設定します。架空データには sample、初期準備中には preparing を true に設定します。
- council_sessions は必須の配列。掲載する会期だけを渡します。各配列内の id は重複しない英数字始まりの文字列（英数字・ハイフン・アンダースコア、128文字以内）です。DBとの照合には元のUUIDを維持します。
- bills と general_questions は council_session_id で会期を指定します。質問の topics は質問・答弁の配列です。
- bills の status は地方版の既存値に加えて、JSON版では `certified`（認定）、`consented`（同意）、`ratified`（承認）、`advisory_response`（答申）を使用できます。`approved` は可決専用です。議案名から推定せず、公式の議決結果に合わせてください。これら4値はSupabaseへの直接登録には使えません。
- bill_contents、faction_stances、bill_member_stances は bill_id で議案に紐づけます。会派の type と議員の stance は異なる列です。faction_id は factions、member_id は council_members を参照します。
- committee_meetings は日付順で独立して表示します。committee_meeting_topics の meeting_id は委員会の開催IDです。
- 議案・質問・委員会は publish_status が published の行だけを表示します。draft と coming_soon、およびその解説や賛否は表示しません。名簿は is_active が true の議員のみ。過去の採決には当時の議員名も表示します。
- URLは http / https、議案の解説本文には通常版と同じMarkdownを利用できます。リンク先、内容の正しさ、公開可否は運営者が確認してください。公開リポジトリの入力自体は誰でも読めるため、非公開資料や個人情報、認証情報を入れないでください。

通常版の管理画面・AI・投稿機能は起動しません。横断検索・記者会見・逐語録は未対応です。利用規約とプライバシーポリシーの詳細は準備中と表示します。
取り込みや自動配信は別工程です。テストは `pnpm --filter web exec vitest run lite` で実行できます。
