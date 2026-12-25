# @blueSky キャンプ場 — 引継ぎメモ（Claude 用）

最終更新: 2026-12-22。別の端末・環境で作業を再開するときは、まずこのファイルを読むこと。

## 概要
- 滋賀県高島市の @blueSky キャンプ場の予約サイト＋管理画面（予約・会計・在庫・LINE 連携）
- 本番: https://bluesky-camp.vercel.app
- GitHub: `bubasparks-Nyogi/bluesky-camp`（`main` へ push すると Vercel が自動デプロイ）
- Supabase project: `frdiafkdjeaslhwlvfxa`
- スタック: Next.js 14 App Router / Supabase / TypeScript / Vitest / Tailwind（`warm-*` パレット）

## 作業ルール
- 回答・コメントは日本語
- Windows ではシェルは Git Bash を使う（PowerShell 禁止）。パスは `"C:\..."` をダブルクォートで囲む
- テスト: `npm test`（Vitest）。`types/reservation.test.ts` の tsc エラーは既存のもので、作業とは無関係
- **DB マイグレーションはオーナーが Supabase の SQL Editor で手動実行する**。Claude は SQL を用意し、適用後に確認するだけ
- 秘密情報（API キー・サービスアカウント鍵・パスワード）はコミットしない。`.env.local` は git 管理外。変数名は `.env.example` を参照
- Vercel CLI のトークンは期限切れ。デプロイは `main` への push で行う
- コミット末尾: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## マイグレーション状況（`supabase/migrations/`）
- 001〜030、032: 本番 DB に適用済み
- **031_electronic_money_account.sql（106 電子マネー科目）: 未適用で保留中。本番公開の直前に適用する**（オーナーの指示）。コード側（振替画面・支払方法の選択肢）は先にデプロイ済み
- **033_menu_proposals.sql（承認待ち提案）: 未適用**。にょぎ専用APIの自動投入を使う前に適用する（未適用でも管理画面・手動版は動作する）

## 実装済みの主な機能
- 予約（連泊割引・季節料金、セルフ変更、チェックイン QR）、Stripe 決済、確認メール、領収書 PDF
- LINE 連携: LIFF で予約と紐付け、Webhook でメッセージ保存、AI で売上案（sale_drafts）を抽出 → 管理画面で承認
- 会計: 仕訳帳（削除時は在庫も戻す）、決算書 P/L・B/S、弥生・freee 向け CSV、振替入力（`/admin/accounting/transfer`）
- 仕入レシート: Google Drive（月別サブフォルダを再帰取得）から取込 → Claude で OCR（`claude-haiku-4-5-20251001`、max_tokens 4096）→ 明細ごとに勘定科目・税率を付け、商品マスタと自動で紐付け、在庫を加算
- 消費税: 免税事業者なので税込経理。明細には税率・税額を記録
- 写真: Drive の Hero／設備紹介フォルダから取込（サムネイルはサービスアカウント経由で中継）
- 商品: 販売中／売切／準備中の状態、ホームページのメニュー掲載。仕入レシートで紐付いた品物は自動でメニュー掲載（`on_menu_display=true`）、在庫ゼロ（料理はレシピ食材が1食分不足）で自動「売り切れ」表示
- AI料理提案: 管理画面「商品・メニュー」のパネルから。主経路は**にょぎ経由**（下記、サイト側のAI利用料なし）。サイトAI経路（`lib/ai/proposeMenu.ts`、Anthropic API）も残置。承認した案だけ料理品目＋レシピ登録（`on_menu_display=true`）
- 紹介コンテンツ（`/admin/showcase`）: ペット・浜・施設・観光スポットを写真と YouTube 動画付きで掲載（CSP で youtube-nocookie を許可済み）

## にょぎ経由のAI料理提案（形式の正本）

マスターが管理画面「商品・メニュー」→「1. 在庫データをコピー」でコピーしたテキストを、にょぎのチャットに貼る。テキストには指示文と次の在庫JSONが入っている（`lib/ai/menuProposalExchange.ts` の `buildNyogiRequestText` が生成）。

```json
{
  "ingredients": [
    { "id": "食材品目のUUID", "name": "牛肉", "unit": "g", "quantity": 2000, "costPrice": 3 }
  ],
  "existingDishNames": ["既存の料理名"]
}
```

- `quantity`: 在庫数量。在庫管理対象でない食材は `null`（常備扱い）
- `costPrice`: 1単位あたりの原価（円）。未設定は `null`

にょぎは次の形式のJSON**だけ**を返すこと（説明文・コードフェンスなしが望ましい。付いていても読み取り側で除去される）。マスターがそれを管理画面の貼り付け欄に入れ、「提案を読み込む」→承認で登録する。

```json
{
  "proposals": [
    {
      "name": "牛串焼き",
      "description": "焚き火で焼く串焼きです",
      "suggestedPrice": 1200,
      "ingredients": [
        { "itemId": "食材品目のUUID", "quantity": 150 }
      ]
    }
  ]
}
```

- `name`: 料理名（1〜100文字）。`existingDishNames` と重複させない
- `description`: お客様向け説明文（0〜500文字、省略可）
- `suggestedPrice`: 売値目安（円、整数、0〜100000）。原価のおよそ3倍・100円単位が目安
- `ingredients`: 1〜20件。`itemId` は在庫JSONの `id` のみ（存在しないIDを含む案は破棄される）。`quantity` は1人前（1食）あたりの分量で、食材の `unit` に合わせる（0より大きく10000以下）
- 提案は3〜5件（最大5件まで読み込まれる）。使える食材が少なすぎる場合は `{"proposals":[]}`

## にょぎ専用API（自動化の土台）

コピー＆貼り付けなしで、にょぎが直接在庫取得・提案投入できるAPI。投入された提案は `menu_proposals` テーブルに承認待ち（pending）で保存され、管理画面「商品・メニュー」の「承認待ちの提案」に表示される。承認で料理＋レシピ登録＋状態 approved、却下で rejected。

- エンドポイント: `GET /api/nyogi/menu-proposals`（在庫取得）、`POST /api/nyogi/menu-proposals`（提案投入）
- 認証: `Authorization: Bearer <NYOGI_API_TOKEN>`。環境変数未設定なら 503、不一致なら 401
- GET レスポンス: 手動版の在庫JSONと同じ形 `{ "ingredients": [{ "id", "name", "unit", "quantity", "costPrice" }], "existingDishNames": [...] }`
- POST リクエスト: 上記の提案JSON（`{"proposals":[...]}`、配列そのものでも可）。検証（zod、存在しない食材IDの案は破棄）を通った案だけ保存。レスポンス `201 { "saved": [{ "id", "name" }], "droppedCount": 破棄件数 }`。有効な案が無ければ 400、テーブル未作成なら 503

```bash
curl -H "Authorization: Bearer $NYOGI_API_TOKEN" \
  https://bluesky-camp.vercel.app/api/nyogi/menu-proposals

curl -X POST -H "Authorization: Bearer $NYOGI_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"proposals":[{"name":"牛串焼き","description":"焚き火で焼く串焼きです","suggestedPrice":1200,"ingredients":[{"itemId":"食材品目のUUID","quantity":150}]}]}' \
  https://bluesky-camp.vercel.app/api/nyogi/menu-proposals
```

### マスター側のセットアップ手順
1. **マイグレーション033の適用**: Supabase ダッシュボード → SQL Editor で `supabase/migrations/033_menu_proposals.sql` の中身を実行する。未適用でも管理画面は落ちず、承認待ち一覧が空表示になるだけ（手動版コピー＆貼り付けは使える）
2. **トークンの設定**: 長いランダム文字列（例: パスワード生成ツールで32文字以上）を用意し、Vercel → プロジェクト → Settings → Environment Variables に `NYOGI_API_TOKEN` として追加（Production）。再デプロイで反映。同じ値をにょぎにも渡す（チャットに貼る場合は取り扱いに注意。漏れたら値を変えて再設定）

## 勘定科目メモ
101 現金 / 102 普通預金 / 103 売掛金 / 104 前払金 / 105 繰越商品 / 106 電子マネー（031 で追加予定） / 201 買掛金 / **202 未払金**（クレジットカード払い） / 203 前受金 / 303 事業主借 / 501 仕入高 / 519 消耗品費

## 外部設定（値は Vercel の環境変数にあり、ここには書かない）
- Google Drive: サービスアカウントにフォルダを共有しないと取込できない（HTTP 404 になる）。`GOOGLE_DRIVE_RECEIPT_FOLDER_ID` / `GOOGLE_DRIVE_HERO_FOLDER_ID` / `GOOGLE_DRIVE_FACILITIES_FOLDER_ID`
- LINE: Messaging API と LINE Login（LIFF）の2チャネル。Webhook は `https://bluesky-camp.vercel.app/api/line/webhook`
- Stripe（B-6 キャッシュレス決済の本格導入）は決済代行会社の選定待ちで保留中

## 残タスク
1. 本番公開の直前に 031 を適用する
2. B-6（決済代行会社が決まったら）
3. LINE リッチメニューは LINE Official Account Manager 側で設定する（背景画像は `docs/line-rich-menu-bg.svg`）

## 参考ドキュメント
- `docs/operations-manual.md`（運用マニュアル）、`docs/admin-usage-guide.md`、`docs/customer-guide.md`、`docs/custom-domain-guide.md`
- 設計書・実装計画: `docs/superpowers/specs/`、`docs/superpowers/plans/`
