# テストと検査

[開発環境](development.md#手元で見る)を準備し、リポジトリのルートで実行します。ブラウザーテストには Chrome または Chromium が必要です。

## テスト

`npm test` で劇場データ、出典リンク、CSV、相性表示の検査を実行します。

`npm run test:e2e` はビルド後、Nuxt の静的サイトを Chrome で開き、スマホ幅と PC 幅で候補検索と絞り込み、カード表示、4D 演出、出典、掲載数、相性、ヘルプ、テーマと見え方シミュレーターを検査します。Chrome または Chromium の実行ファイルは環境変数 `CHROME_BIN` で指定できます。

## 開発用の検査

```sh
npm run check
```

`check` はロックファイル、秘密情報、JavaScript、CSS、ビルド後の HTML、Vue と TypeScript の型、単体テスト、ブラウザーテストを順番に確認します。

PR と `main` へのプッシュで、[各ワークフロー](../.github/workflows) が個別に実行されます。`main` へのマージには、Actionlint、ロックファイル検査、Secretlint、ESLint、Stylelint、Markuplint、型検査と[ビルド](../.github/workflows/build.yml)、[単体テスト](../.github/workflows/test.yml)、[E2E テスト](../.github/workflows/test-e2e.yml)の計10件が必須です。Lighthouse は計測用です。

[README](../README.md) 先頭のバッジで各ワークフローの結果を確認できます。個別の手動実行も可能です。

必要な検査だけを実行する場合は、次のコマンドから選べます。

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

画面を変更した場合は `npm run generate` の後に `npm run preview` で生成済みサイトを開き、スマホ幅と PC 幅でライト・ダーク両方を確認します。

## 検査範囲と例外

- Secretlint はソース、設定、ドキュメント、劇場データを調べます。生成物、依存パッケージ、画像は除きます。
- ESLint は共有設定を使い、内部関数を含めて JSDoc を検査します。共有設定に含まれないブラウザー固有の API や型は `globalThis` を使って明示します。
- 型検査は Nuxt アプリ、`eslint.config.ts`、[ブラウザー用の型検査設定](../tsconfig.browser.json) に含めた JavaScript が対象です。機能を切り出すときは JSDoc で引数と戻り値を明示し、`checkJs` の対象に加えてください。ブラウザー用の CSS と JavaScript はビルド前のソースを検査します。
- Stylelint は `stylelint-config-standard` を使います。詳細度が異なるセレクターを同じ要素に適用する場合は、詳細度の低いものから順に記述します。
- Markuplint は `markuplint:recommended` を使い、生成後の `.output/public/index.html` を検査します。Nuxt のスクリプト先読みリンクでは `as`、アイコンの SVG では `xmlns:xlink` を許可しています。
- `eslint-plugin-tsdoc` の間接依存を `overrides` で他の ESLint プラグインと同じ系列にそろえています。更新時はこの指定を外せるか、`npm ci`、`npm audit`、`npm run check` で確認してください。

## Lighthouse で計測する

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
