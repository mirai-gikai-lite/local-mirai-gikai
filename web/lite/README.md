# JSONで地方議会を公開する

[入力例](example.json) をコピーし、自治体ごとの UTF-8 JSON を用意します。
GIKAI_JSON にリポジトリのルートからの相対パスか絶対パスを設定し、ルートで
`pnpm build:json` を実行します。未指定なら停止します。別リポジトリから取得したファイルも指定できます。
成功した場合だけ、専用の空の作業環境で生成した `web/out-json/` を Pages の公開対象にしてください。
リンクは相対パスなので /soka/ などの配下でも動作します。更新時は再ビルドが必要です。

## 入力

地方版のテーブル名と列名に合わせた公開用の抜粋です。DBの完全なダンプや復元用バックアップではありません。
[検証定義](data.ts) と [地方版の型](../../packages/supabase/types/supabase.types.ts) を参照してください。

- site は name、operator、sourceCodeUrl（稼働版のソース）、updated（YYYY-MM-DD）が必須。架空データには sample を true に設定します。
- council_sessions は必須の配列。掲載する会期だけを渡します。各配列内の id は重複しない文字列です。DBとの照合には元のUUIDを維持します。
- bills と general_questions は council_session_id で会期を指定します。質問の topics は質問・答弁の配列です。
- bill_contents、faction_stances、bill_member_stances は bill_id で議案に紐づけます。会派の type と議員の stance は異なる列です。faction_id は factions、member_id は council_members を参照します。
- committee_meetings は日付順で独立して表示します。committee_meeting_topics の meeting_id は委員会の開催IDです。
- 議案・質問・委員会は publish_status が published の行だけを表示します。draft と coming_soon、およびその解説や賛否は表示しません。名簿は is_active が true の議員のみ。過去の採決には当時の議員名も表示します。
- URLは http / https、本文はプレーンテキストです。リンク先、内容の正しさ、公開可否は運営者が確認してください。公開リポジトリの入力自体は誰でも読めるため、非公開資料や個人情報、認証情報を入れないでください。

通常版の管理画面・AI・投稿機能は起動しません。JSONモードは会期ごとに議案や質問を展開できる閲覧専用の1ページです。
取り込みや自動配信は別工程です。テストは `pnpm --filter web exec vitest run lite` で実行できます。
