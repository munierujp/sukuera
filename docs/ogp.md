# 共有画像とアイコンの更新

[共有画像](../public/sukuera-ogp.png)は赤い壁と客席、白いスクリーンの構図です。上段に「映画館のスクリーン選びに」、下段に「スクエラ」を配置します。サイト名とコピーは [metadata.mjs](../src/metadata.mjs) の `siteName` と `tagline` から取得し、OGP と X の画像代替テキストにも使います。コピーを変える場合は README 冒頭も更新します。検索結果や共有カードのタイトルにはコピーを追加しません。

## 素材と配色

- [assets/ogp.svg](../assets/ogp.svg) に劇場の壁、スクリーン、座席の原形と文字の配置を定義しています。[scripts/brand.mjs](../scripts/brand.mjs) が客席を3列に並べ、文字を入れます。
- [public/favicon.svg](../public/favicon.svg) がアイコンの原画です。小さいタブでも赤が見えるよう、座席より面積の大きいスクリーンに赤を使いました。暗い背景で客席との境界を残しています。
- サイトの操作部分はモノトーンを維持します。ブラウザーのテーマ色はライトで `#f8f8f8`、ダークで `#151515` です。[マニフェスト](../public/site.webmanifest) では起動時の背景をアイコンに合わせて `#260e18` にしています。

## 再生成

Node.js 26 と Chrome を用意し、リポジトリのルートで実行します。Chrome の場所を指定する場合は環境変数 `CHROME_BIN` を使います。

```sh
npm ci
node scripts/brand.mjs
npm run test:e2e
```

制作環境は macOS 26.6 です。OS 付属のヒラギノ角ゴシック（Hiragino Sans）を使用し、コピーは太さ 700 で 49px、サイト名は W9 で 182px に設定しています。再生成前に使用する環境のフォントの利用条件を確認してください（[macOS Tahoe 26 使用許諾の 2.E](https://www.apple.com/legal/sla/docs/macOSTahoe.pdf#page=3)）。文字は PNG に描画し、フォントファイルは配布しません。W9 が見つからない場合は生成を中止します。

生成コマンドは以下のファイルを上書きします。通常のサイトビルドではリポジトリにある生成済み画像を使います。

| public 配下のファイル | 寸法と用途 |
| --- | --- |
| sukuera-ogp.png | 1200 × 630、OGP と X カード共通 |
| favicon.ico、icon-32.png | ICO に 16・32・48px を収録。PNG は 32px |
| apple-touch-icon.png | 180px、ホーム画面用 |
| icon-192.png、icon-512.png | 192px、512px の通常アイコン |
| icon-maskable.png | 512px、マスク用に四辺に 72px の余白 |

## 確認

1. 共有画像を原寸と幅 320px で開き、文字の欠けやスクリーン枠との重なりを確認します。タブとヘッダーはライト・ダークの両方で見比べます。
2. `npm run preview` で一覧とアスペクト比比較を開き、タイトル、画像 URL、代替テキストを照合します。手動のテーマ切り替えと端末設定への追従も確認します。
3. 公開後、[本番画像](https://sukuera.munieru.app/sukuera-ogp.png) が HTTP 200 で取得でき、更新後の PNG と一致することを確認します。両ページの URL を SNS の投稿作成画面に貼り、画像と各ページのタイトルを確認します。
4. 対応するスマホでホーム画面に追加し、表示名、アイコンの切り抜き、起動時の背景と開始ページを確認します。
