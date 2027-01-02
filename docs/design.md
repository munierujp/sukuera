# 画面設計と編集箇所

[開発サーバー](development.md#手元で見る)で対象ページを開きます。[Nuxt 設定](../nuxt.config.ts)で静的生成を設定し、[共通フレーム](../app/components/SiteFrame.vue)と[テーマ選択](../app/components/ThemeMenu.vue)を各ページで使います。

| 画面 | 編集箇所 | 変更後に確認する動作 |
| --- | --- | --- |
| [一覧](../app/pages/index.vue) `/` | [テンプレート](../src/template.html)・[一覧の生成](../src/render.mjs)・[操作](../src/app.js) | 絞り込み後にテーブルとカードを切り替え、件数・掲載値・出典を照合する |
| [見え方シミュレーター](../app/pages/simulator.vue) `/simulator/` | [テンプレート](../src/ratios.html)・[操作](../src/ratios.js)・[比較図の共通処理](../src/shared.js) | 作品とスクリーンの比率を変え、図と黒帯・カットの数値を照合する |
| [ヘルプ](../app/pages/help.vue) `/help/` | [本文と図](../src/help.html)・[スタイル](../src/help.css) | 目次から各章を開き、一覧に戻ったときの絞り込みとスクロール位置を確認する |

## 一覧の表示と読み込み

公開サイトの初期表示はテーブルが24件、カードが8件です。末尾に近づくと24件ずつ追加します。絞り込みは初めから全件が対象です。

一覧とシミュレーターの CSS は [src/styles/](../src/styles/) に機能別に分けています。[src/style.css](../src/style.css) の `@import` 順に読み込み、最後にタッチ操作向けの寸法を適用します。

[Nuxt の設定](../nuxt.config.ts) で共通 CSS の HTML への埋め込みを止め、ページ間で同じファイルを再利用します。[一覧](../app/pages/index.vue) を直接開くときは、生成済み HTML に劇場データが含まれます。別ページから初めて一覧に移動するときは、一覧ページが、[生成スクリプト](../scripts/prepare.mjs)の出力した `/comparison/list.json` を `cache: no-cache` で再検証します。一覧だけの更新では JavaScript のファイル名が変わらず、更新前のページからも同じ URL で一覧を取得できます。ヘルプの掲載数や更新履歴も変わる場合は、ヘルプを含む JavaScript も更新されます。

確認には Chrome の開発者ツールの Network を使います。キャッシュ無効化をオフにして、初回表示、同じ URL への再訪、劇場データ更新後の再読み込みで転送量を比較します。更新後は一覧と出典に変更が反映されること、変更のない CSS が再利用されることを確認します。

出典・日付・補足は一覧 HTML に含め、出典を初めて開いたときに解析します。[方式の比較と計測結果](proof-performance-35.md)を参照してください。

## 共有画像と検索エンジン向けの設定

- [public/](../public) にファビコンと共有用画像があります。[画像の再生成手順](ogp.md)を参照してください。正規 URL と共有画像の URL は [src/metadata.mjs](../src/metadata.mjs) の `PUBLIC_BASE` を参照します。
- `npm run generate` は同じ公開 URL から `robots.txt` と `sitemap.xml` を生成します。サイトマップには一覧・見え方シミュレーター・ヘルプの正規 URL を掲載します。ドメイン切り替え後に両ファイルを本番で確認し、Google Search Console で新しいサイトマップを送信します。

## 比較図の画像

比較図の[サンプル画像](../assets/landscape.jpg)は、スクエラ用に ChatGPT で生成した風景をもとに、上下の見切れが分かるようワシと犬を加えて再生成しました。[アニメ風の画像](../assets/anime.jpg)と[CGアニメ風の画像](../assets/cg.jpg)もスクエラ用に ChatGPT で生成しました。正面と左右のスクリーンには、同じ画像の異なる範囲を表示しています。[元画像の生成元と利用条件の確認記録](https://github.com/munierujp/sukuera/issues/88)
