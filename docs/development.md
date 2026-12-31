# スクエラの開発ガイド

コマンドはリポジトリのルートで実行してください。変更を提出する手順は[参加方法](../CONTRIBUTING.md)をご覧ください。

## 手元で見る

Nuxt 4、Vue 3、TypeScript、Nuxt UI、Tailwind CSS を使っています。Node.js 26 と npm 12.2.3 以上 13 未満を用意します。nvm を使う場合は、リポジトリのルートで `nvm install` と `nvm use` を実行してください。

```sh
npm install --global corepack@0.37.0 --ignore-scripts
corepack enable npm
npm ci
npm run dev
```

ターミナルに表示された URL を開きます。一覧は `/`、見え方シミュレーターは `/simulator/`、ヘルプは `/help/` です。ヘッダーの「？」からヘルプを開けます。シミュレーターやヘルプから一覧に戻ると、絞り込み条件が維持されます。

開発サーバーの起動時に [scripts/prepare.mjs](../scripts/prepare.mjs) が劇場データから各ページの HTML を生成し、画像とライセンス表記を準備します。HTML テンプレート、劇場データや画像を変更したときは開発サーバーを再起動してください。`generated/` と `public/comparison/` は自動生成されます。

## ビルドと配布

```sh
npm run build
npm run preview
```

[プレビュー](http://127.0.0.1:3827/) で静的配信時の表示を確認できます。ローカルでのビルドでは公開されません。

| 生成物 | 用途 |
| --- | --- |
| `.output/public/` | Nuxt が静的生成した公開用ファイル一式 |
| `build/screens.csv` | 一覧を表計算ソフトで開くための CSV |
| `build/dates.csv` | 項目ごとの掲載内容・確認日・調査日の CSV |

`npm run build` は `npm run generate` と同じく、公開サイトだけを生成します。CSV が必要なときは `npm run export` を実行してください。Node.js の標準モジュールだけで動作し、サイトのビルドは不要です。

### GitHub Pages への公開

[公開サイト](https://sukuera.munieru.app/) は独自ドメインのルートで配信します。[公開ワークフロー](../.github/workflows/pages.yml) は `munierujp/sukuera` の `main` へのプッシュ、または `main` を選んだ手動実行で動きます。PR の作成・更新では公開しません。

1. `npm ci` と `npm run generate` を実行します。
2. `node --test checks/site.mjs` で生成したサイトをスマホ幅と PC 幅で検査します。
3. 検査が通ったら `.output/public/` だけを GitHub Pages に配信します。CSV の出力先 `build/` は配信対象外です。

Settings → Pages では GitHub Actions を選び、独自ドメイン `sukuera.munieru.app` と Enforce HTTPS を維持します。公開ジョブはリポジトリIDとブランチで制限しています。再公開する場合は Actions → GitHub Pages に公開 → Run workflow で `main` を選択します。

[リポジトリ名と独自ドメインの移行手順](migration.md)に、旧URLの廃止と切り戻し方法をまとめています。

### GitHub でのリリース

リリース用の PR では、[ヘルプ](../src/help.html) の「サイトの更新履歴」の先頭に、バージョン、公開日（日本時間）、利用者向けの主な変更を追記します。説明の末尾に、そのバージョンの GitHub リリースへのリンクを添えます。

劇場データはバージョンを据え置いたまま随時公開します。GitHub のリリースノートには、前回のリリース以降に公開した劇場データの更新もまとめて記載します。対象は前回のタグからの差分と[劇場データの更新履歴](../data/changes.json)を照合して確認します。

1. リリース前に `npm version <バージョン> --no-git-tag-version` を実行します。たとえば `npm version 0.6.0 --no-git-tag-version` で、コミットやタグを作らずに `package.json` と `package-lock.json` を更新できます。
2. 両ファイルの変更を同じ PR に含めてマージし、リリース対象の `main` のコミットで CI と公開が成功したことを確認します。
3. そのコミットのバージョンに `v` を付けた文字列（例 `v0.6.0`）をタグ名とリリースタイトルに使います。生成物は添付しません。公開サイトは GitHub Pages で配信します。

## テスト

`npm test` で劇場データ、出典リンク、CSV、相性表示の検査を実行します。

`npm run test:e2e` はビルド後、Nuxt の静的サイトを Chrome で開き、スマホ幅と PC 幅で候補検索と絞り込み、カード表示、4D 演出、出典、掲載数、相性、ヘルプ、テーマと見え方シミュレーターを検査します。Chrome または Chromium の実行ファイルは環境変数 `CHROME_BIN` で指定できます。

## 開発用の検査

Node.js 26、npm 12.2.3 以上 13 未満と Chrome または Chromium を使います。リポジトリのルートで開発用パッケージをインストールし、CI と同じ検査を実行します。

```sh
npm ci
npm run check
```

`check` はロックファイル、秘密情報、JavaScript、CSS、ビルド後の HTML、Vue と TypeScript の型、単体テスト、ブラウザーテストを順番に確認します。

PR と `main` へのプッシュで、[各ワークフロー](../.github/workflows) が個別に実行されます。`main` へのマージには、7つの検査と[ビルド](../.github/workflows/build.yml)、[単体テスト](../.github/workflows/test.yml)、[E2E テスト](../.github/workflows/test-e2e.yml)の計10件が必須です。Lighthouse は計測用です。

ページ先頭のバッジで各ワークフローの結果を確認できます。個別の手動実行も可能です。

必要な検査だけを実行する場合は、`npm ci` の後に次のコマンドから選べます。

```sh
npm run lint:lockfile
npm run lint:secrets
npm run lint:eslint
npm run lint:css
npm run lint:html
npm run typecheck
npm test
npm run test:e2e
```

`lint:html` は静的生成した `.output/public/index.html` を検査します。[検査範囲と例外](../CONTRIBUTING.md#検査範囲と例外) も参照してください。

### Lighthouse で計測する

```sh
npm run lighthouse
```

`npm run lighthouse` は静的サイトを生成し、[Lighthouse CI の設定](../.lighthouserc.json) に従って `.output/public/` を一時配信し、トップページをモバイルと PC の順に各3回計測します。

ローカルでの計測時間は、サイト生成を除いてモバイル約30秒、PC 約27秒でした（macOS、Node.js 26.6.0、ヘッドレス Chrome 159、Lighthouse CI 0.18.0、Lighthouse 13.9.0）。

Lighthouse CI が端末ごとに代表レポートを1件選びます。FCP と TTI のそれぞれの中央値からの差を二乗し、その合計が最も小さい回を選ぶため、項目別のスコアが中央値と一致するとは限りません。

ローカルでは `build/lighthouse-mobile/` と `build/lighthouse-desktop/` に、各回の HTML と JSON が日時付きのファイル名で保存されます。`manifest.json` で `isRepresentativeRun` が `true` の項目を探し、`htmlPath` のファイル名に対応する HTML をブラウザーで開いてください。`summary` で各回のスコアを比較できます。

[GitHub Actions の lighthouse](../.github/workflows/lighthouse.yml) ではモバイルと PC を並列で計測します。実行結果の Artifacts から `lighthouse-mobile` と `lighthouse-desktop` をダウンロードできます。スコアは環境により変動するためマージ条件には含めていません。

Nuxt 移行前の参考値は macOS、Node.js 26.6.0、ヘッドレス Chrome 159、Lighthouse CI 0.16.1（Lighthouse 13.6.0）のローカル計測です。

| 条件 | パフォーマンス | アクセシビリティ | ベストプラクティス | SEO |
| --- | ---: | ---: | ---: | ---: |
| モバイル | 61 | 100 | 100 | 100 |
| デスクトップ | 98 | 100 | 100 | 100 |

## 掲載内容を更新する

[都道府県別の劇場ファイル](../data/theaters) は1劇場につき1つのJSONです。対象スクリーンの値、出典、確認日を同じ箇所で更新できます。例は [USシネマつくば](../data/theaters/08-ibaraki/us-cinemas-tsukuba.json) を参照してください。

[編集方法とPRの手順](../data/README.md) に沿って変更し、ビルドとテストを実行します。

新しいグループは [data/groups.json](../data/groups.json) にグループ名とIDを登録します。

## 画面と公開設定

- [app/](../app) にページと Vue コンポーネント、[nuxt.config.ts](../nuxt.config.ts) に静的生成と画面の共通設定があります。
- ヘルプの[本文と図](../src/help.html)と[スタイル](../src/help.css)は `/help/` で確認できます。
- [一覧のテンプレート](../src/template.html)と[操作処理](../src/app.js)、[シミュレーターのテンプレート](../src/ratios.html)、[比較図などの共通処理](../src/shared.js)は `src/` にあります。公開サイトの初期表示はテーブルが24件、カードが8件です。末尾に近づくと24件ずつ追加します。絞り込みは初めから全件が対象です。
- 一覧とシミュレーターの CSS は [src/styles/](../src/styles/) に機能別に分けています。[src/style.css](../src/style.css) の `@import` 順に読み込み、最後にタッチ操作向けの寸法を適用します。
- [public/](../public) にファビコンと共有用画像があります。[画像の再生成手順](ogp.md)を参照してください。正規 URL と共有画像の URL は [src/metadata.mjs](../src/metadata.mjs) の `PUBLIC_BASE` を参照します。
- `npm run generate` は同じ公開 URL から `robots.txt` と `sitemap.xml` を生成します。サイトマップには一覧・見え方シミュレーター・ヘルプの正規 URL を掲載します。ドメイン切り替え後に両ファイルを本番で確認し、Google Search Console で新しいサイトマップを送信します。

### キャッシュと劇場データの更新

GitHub Pages が返すキャッシュ設定を使います。本番で確認した HTML と `/_nuxt/` の CSS・JavaScript はいずれも `Cache-Control: max-age=600` です。公開直後はブラウザーに最大10分ほど以前の HTML が残ることがあります。HTML の再検証には配信元の `ETag` を使い、CSS・JavaScript は内容に応じてファイル名のハッシュが変わるため、新しい HTML から更新版を参照できます。

[Nuxt の設定](../nuxt.config.ts) で共通 CSS の HTML への埋め込みを止め、ページ間で同じファイルを再利用します。[一覧](../app/pages/index.vue) を直接開くときは、生成済み HTML に劇場データが含まれます。別ページから初めて一覧に移動するときは、[生成スクリプト](../scripts/prepare.mjs) が同じ一覧を格納した `/comparison/list.json` を `cache: no-cache` で再検証します。一覧だけの更新では JavaScript のファイル名が変わらず、更新前のページからも同じ URL で一覧を取得できます。ヘルプの掲載数や更新履歴も変わる場合は、ヘルプを含む JavaScript も更新されます。

確認には Chrome の開発者ツールの Network を使います。キャッシュ無効化をオフにして、初回表示、同じ URL への再訪、劇場データ更新後の再読み込みで転送量を比較します。更新後は一覧と出典に変更が反映されること、変更のない CSS が再利用されることを確認します。

## 比較図の画像

比較図の[サンプル画像](../assets/landscape.jpg)は、スクエラ用に ChatGPT で生成した風景をもとに、上下の見切れが分かるようワシと犬を加えて再生成しました。[アニメ風の画像](../assets/anime.jpg)と[CGアニメ風の画像](../assets/cg.jpg)もスクエラ用に ChatGPT で生成しました。正面と左右のスクリーンには、同じ画像の異なる範囲を表示しています。[元画像の生成元と利用条件の確認記録](https://github.com/munierujp/sukuera/issues/88)

## ライセンス表記の更新

公開用ビルドでは Vite がクライアントに含まれるパッケージのバージョンと許諾文を収集します。アイコンは別途 [scripts/licenses.mjs](../scripts/licenses.mjs) で補っています。Lucide の更新時は [収録した原文](https://github.com/lucide-icons/lucide/blob/d12716834ef2abe45c351e72f023ab69b6738fe2/LICENSE) と更新先を比較し、変更があれば [licenses/Lucide.txt](../licenses/Lucide.txt) と参照先を更新してください。素材を追加したときは該当する表記を追加して `npm run test:e2e` を実行します。
