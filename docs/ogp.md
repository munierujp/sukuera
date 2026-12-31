# 共有画像とアイコンの更新

[共有画像](../public/sukuera-ogp.png)は赤いカーテンと2列の客席、黒いグラデーションのスクリーンで構成します。上から「映画館のスクリーン選びに」「スクエラ」「https://sukuera.munieru.app/」を白文字で表示します。コピー・サイト名・URL は [metadata.mjs](../src/metadata.mjs) の `tagline`・`siteName`・`PUBLIC_BASE` を参照し、OGP と X の画像代替テキストにも使います。コピーを変える場合は README 冒頭も更新します。検索結果や共有カードのタイトルにはコピーを追加しません。

## 素材と配色

- [assets/ogp.svg](../assets/ogp.svg) にカーテン、スクリーン、座席の原形を定義しています。[scripts/generate-ogp.mjs](../scripts/generate-ogp.mjs) が座席と文字を配置し、Takumi で PNG を生成します。
- [public/favicon.svg](../public/favicon.svg) がアイコンの原画です。小さいタブでも赤が見えるよう、座席より面積の大きいスクリーンに赤を使いました。暗い背景で客席との境界を残しています。
- サイトの操作部分はモノトーンを維持します。ブラウザーのテーマ色はライトで `#f8f8f8`、ダークで `#151515` です。[マニフェスト](../public/site.webmanifest) では起動時の背景をアイコンに合わせて `#260e18` にしています。

## 再生成

リポジトリ指定の Node.js と npm で `npm ci` を実行してから、対象に応じて以下のコマンドを使います。通常のビルドでは生成済み画像を配信します。

### 共有画像

macOS のヒラギノ角ゴシック（コピーは W6、サイト名は W9、URL は W3）が必要です。書体がない場合は画像を書き出す前に停止します。フォントファイルはリポジトリに追加しません。再生成前に使用する環境のフォントの利用条件を確認してください（[macOS Tahoe 26 使用許諾の 2.E](https://www.apple.com/legal/sla/docs/macOSTahoe.pdf#page=3)）。

```sh
npm run generate:ogp
```

### アイコン

Chrome を用意し、次のコマンドを実行します。Chrome の場所は `CHROME_BIN` で指定できます。

```sh
node scripts/brand.mjs
```

### 出力先

| public 配下のファイル | 寸法と用途 |
| --- | --- |
| sukuera-ogp.png | 1200 × 630、OGP と X カード共通 |
| favicon.ico、icon-32.png | ICO に 16・32・48px を収録。PNG は 32px |
| apple-touch-icon.png | 180px、ホーム画面用 |
| icon-192.png、icon-512.png | 192px、512px の通常アイコン |
| icon-maskable.png | 512px、マスク用に四辺に 72px の余白 |

## 確認

1. `npm run test:e2e` で共有カードのメタデータを検証します。共有画像を原寸と幅 320px で開き、文字の欠けやスクリーン枠との重なりを確認します。タブとヘッダーはライト・ダークの両方で見比べます。
2. `npm run preview` で一覧と見え方シミュレーターを開き、タイトル、画像 URL、代替テキストを照合します。手動のテーマ切り替えと端末設定への追従も確認します。
3. 公開後、[本番画像](https://sukuera.munieru.app/sukuera-ogp.png) が HTTP 200 で取得でき、更新後の PNG と一致することを確認します。両ページの URL を SNS の投稿作成画面に貼り、画像と各ページのタイトルを確認します。
4. 対応するスマホでホーム画面に追加し、表示名、アイコンの切り抜き、起動時の背景と開始ページを確認します。
