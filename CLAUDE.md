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

## 実装済みの主な機能
- 予約（連泊割引・季節料金、セルフ変更、チェックイン QR）、Stripe 決済、確認メール、領収書 PDF
- LINE 連携: LIFF で予約と紐付け、Webhook でメッセージ保存、AI で売上案（sale_drafts）を抽出 → 管理画面で承認
- 会計: 仕訳帳（削除時は在庫も戻す）、決算書 P/L・B/S、弥生・freee 向け CSV、振替入力（`/admin/accounting/transfer`）
- 仕入レシート: Google Drive（月別サブフォルダを再帰取得）から取込 → Claude で OCR（`claude-haiku-4-5-20251001`、max_tokens 4096）→ 明細ごとに勘定科目・税率を付け、商品マスタと自動で紐付け、在庫を加算
- 消費税: 免税事業者なので税込経理。明細には税率・税額を記録
- 写真: Drive の Hero／設備紹介フォルダから取込（サムネイルはサービスアカウント経由で中継）
- 商品: 販売中／売切／準備中の状態、ホームページのメニュー掲載
- 紹介コンテンツ（`/admin/showcase`）: ペット・浜・施設・観光スポットを写真と YouTube 動画付きで掲載（CSP で youtube-nocookie を許可済み）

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
