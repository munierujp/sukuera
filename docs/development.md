# スクエラの開発ガイド

コマンドはリポジトリのルートで実行してください。変更を提出する手順は[参加方法](../CONTRIBUTING.md)をご覧ください。

## 手元で見る

Nuxt 4、Vue 3、TypeScript、Nuxt UI、Tailwind CSS を使っています。[.nvmrc](../.nvmrc) 指定の Node.js と [package.json](../package.json) の `packageManager` 指定の npm を用意します。nvm を使う場合は、リポジトリのルートで `nvm install` と `nvm use` を実行してください。

npm のバージョンを Corepack で管理する場合は次の設定を行います。

```sh
npm install --global corepack@0.37.0 --ignore-scripts
corepack enable npm
```

依存関係をインストールします。

```sh
npm ci
```

開発サーバーを起動する場合は次を実行します。

```sh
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

## 次に読む資料

- [掲載データの編集](../data/README.md)と[画面設計](design.md)で変更箇所を確認します。
- [テストと検査](testing.md)で動作や性能を確認します。
- [公開と復旧](deployment.md)に本番反映とリリースの手順があります。

## ライセンス表記の更新

公開用ビルドでは Vite がクライアントに含まれるパッケージのバージョンと許諾文を収集します。アイコンは別途 [scripts/licenses.mjs](../scripts/licenses.mjs) で補っています。Lucide の更新時は [収録した原文](https://github.com/lucide-icons/lucide/blob/d12716834ef2abe45c351e72f023ab69b6738fe2/LICENSE) と更新先を比較し、変更があれば [licenses/Lucide.txt](../licenses/Lucide.txt) と参照先を更新してください。素材を追加したときは該当する表記を追加して `npm run test:e2e` を実行します。
