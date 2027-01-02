# スクエラの作業手順

[開発ガイド](docs/development.md)に従って Node.js と npm を準備し、リポジトリのルートでコマンドを実行します。編集設定は [.editorconfig](.editorconfig) に合わせます。

## 変更別の確認

| 変更 | 参照先 | 確認方法 |
| --- | --- | --- |
| 劇場データ | [掲載データの編集](data/README.md) | 値・出典・日付と更新履歴を照合し、`npm test`、`npm run generate`、`npm run preview` で一覧とヘルプを確認する |
| 画面・操作 | [画面設計](docs/design.md) | `npm run check` の後に `npm run preview` でスマホ幅と PC 幅、ライト・ダーク両方を確認する |
| 初期表示・性能 | [Lighthouse 計測](docs/testing.md#lighthouse-で計測する) | 変更前後で `npm run lighthouse` を同じ環境で実行し、端末別に比較する |
| 共有画像 | [共有画像とアイコン](docs/ogp.md) | `npm run generate:ogp` で再生成し、原寸と幅 320px の表示、`npm run test:e2e` の結果を確認する |
| 依存関係・ビルド設定 | [テストと検査](docs/testing.md) | `npm ci` と `npm run check` を実行し、依存関係の変更ではロックファイルの差分も確認する |
| ドキュメント | [開発・参加方法](README.md#開発参加方法) | 相対リンクと見出し、コマンドと [package.json](package.json) の対応を確認し、`git diff --check` と `npm run lint:secrets` を実行する |

## 編集対象と生成物

- [劇場データ](data/theaters)は1館1ファイルです。掲載内容の変更には [data/changes.json](data/changes.json) を含めます。非公開の情報提供フォームの回答や個人情報は記載しません。
- 画面の変更は [app/](app) と [src/](src) の該当箇所で行います。[生成処理](scripts/prepare.mjs)が作る `generated/` と `public/comparison/` は直接編集しません。テンプレートやデータの変更後は開発サーバーを再起動します。
- [Git の除外設定](.gitignore)にあるビルド出力や依存パッケージはコミットしません。共有画像とアイコンは生成済みファイルも Git で管理するため、生成元と一緒に差分を確認します。

## 提出と公開

[参加方法](CONTRIBUTING.md)に従い、PR には変更理由と検証結果を日本語で記載します。[リポジトリ基準](https://github.com/munierujp/skills/blob/main/skills/github-repo-standards/SKILL.md)と[スタイルガイド](https://github.com/munierujp/styleguide)も参照してください。公開・復旧やリリースを行う場合は[公開手順](docs/deployment.md)を確認します。
