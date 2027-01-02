# 公開と復旧

## GitHub Pages への公開

[公開サイト](https://sukuera.munieru.app/) は独自ドメインのルートで配信します。[公開ワークフロー](../.github/workflows/pages.yml) は `munierujp/sukuera` の `main` へのプッシュ、または `main` を選んだ手動実行で動きます。PR の作成・更新では公開しません。

1. `npm ci` と `npm run generate` を実行します。
2. `node --test checks/site.mjs` で生成したサイトをスマホ幅と PC 幅で検査します。
3. 検査が通ったら `.output/public/` だけを GitHub Pages に配信します。CSV の出力先 `build/` は配信対象外です。

Settings → Pages では GitHub Actions を選び、独自ドメイン `sukuera.munieru.app` と Enforce HTTPS を維持します。公開ジョブはリポジトリIDとブランチで制限しています。再公開する場合は Actions → GitHub Pages に公開 → Run workflow で `main` を選択します。

[リポジトリ名と独自ドメインの移行手順](migration.md)に、旧URLの廃止と切り戻し方法をまとめています。

## 公開後の確認

[公開ワークフローの実行履歴](https://github.com/munierujp/sukuera/actions/workflows/pages.yml)で対象コミットの `build-pages` と `deploy` の成功を確認します。[一覧](https://sukuera.munieru.app/)で絞り込みと出典を確認し、[見え方シミュレーター](https://sukuera.munieru.app/simulator/)と[ヘルプ](https://sukuera.munieru.app/help/)も直接開きます。変更した値や表示を[手元のプレビュー](development.md#ビルドと配布)と照合してください。

GitHub Pages が返すキャッシュ設定を使います。本番で確認した HTML と `/_nuxt/` の CSS・JavaScript はいずれも `Cache-Control: max-age=600` です。公開直後はブラウザーに最大10分ほど以前の HTML が残ることがあります。HTML の再検証には配信元の `ETag` を使い、CSS・JavaScript は内容に応じてファイル名のハッシュが変わるため、新しい HTML から更新版を参照できます。

## 公開に失敗したとき・変更を戻すとき

1. 実行履歴で失敗したジョブと直前に公開が成功したコミットを確認します。`build-pages` が失敗した場合、その実行では配信されません。
2. 一時的な失敗なら、対象の変更が現在の `main` に含まれていることを確認し、`main` から公開ワークフローを手動実行します。ソースに問題がある場合は[テスト](testing.md)で再現し、修正を PR にします。
3. 公開済みの変更を急いで戻す場合は、原因となった PR の差分を取り消す PR を最新の `main` から作ります。劇場データと更新履歴の整合性、後続の修正が残ることを確認し、検査後にマージします。
4. 新しい公開が成功したら、キャッシュを無効にして該当ページを再読み込みし、問題が解消したことを確認します。再読み込み後も不具合が残る場合は公開対象のコミットと配信内容を再照合します。

## GitHub でのリリース

リリース用の PR では、[ヘルプ](../src/help.html) の「サイトの更新履歴」の先頭に、バージョン、公開日（日本時間）、利用者向けの主な変更を追記します。説明の末尾に、そのバージョンの GitHub リリースへのリンクを添えます。

劇場データはバージョンを据え置いたまま随時公開します。GitHub のリリースノートには、前回のリリース以降に公開した劇場データの更新もまとめて記載します。対象は前回のタグからの差分と[劇場データの更新履歴](../data/changes.json)を照合して確認します。

1. リリース前に `npm version <バージョン> --no-git-tag-version` を実行します。たとえば `npm version 1.4.0 --no-git-tag-version` で、コミットやタグを作らずに `package.json` と `package-lock.json` を更新できます。
2. 両ファイルの変更を同じ PR に含めてマージし、リリース対象の `main` のコミットで CI と公開が成功したことを確認します。
3. そのコミットのバージョンに `v` を付けた文字列（例 `v1.4.0`）をタグ名とリリースタイトルに使います。生成物は添付しません。公開サイトは GitHub Pages で配信します。
