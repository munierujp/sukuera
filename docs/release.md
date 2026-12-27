# 通常リリースの確認と切り戻し

[公開ワークフロー](../.github/workflows/pages.yml) は `main` の更新ごとに静的サイトを配信する。GitHub Release のタグや添付ファイルを変更してもサイトは戻らない。通常の切り戻しでは DNS と独自ドメインの設定を維持する。

## 公開前

1. 現在の本番が正常なことを確認し、直近の正常な配信のコミットと実行 URL を控える。失敗・キャンセル・実行中の行は復旧先に使わない。
2. [README の手順](../README.md#手元で見る)で Node.js 26 と Chrome を用意し、対象ブランチで `npm ci`、`npm run check`、`npm run preview` の順に実行する。PR の検査結果も確認する。
3. [プレビュー](http://127.0.0.1:3827/) で下表を確認する。単体版を配布するときは `build/screenx.html` を直接開き、オフラインでも一覧と見え方シミュレーターを使えることを確認する。

```sh
gh run list --workflow pages.yml --branch main --limit 5 --json headSha,conclusion,url
```

### 公開前後に共通の操作

PC 幅（1440px）とスマホ幅（390px）でライト・ダークを切り替える。端末設定への追従、文字やボタンの見切れ、ページ全体の横はみ出しも確認する。実機とブラウザーの画面幅変更は記録で区別する。

| 操作 | 確認すること |
| --- | --- |
| 一覧を開いて末尾までスクロール | 初期表示後も追加の行が現れ、全件数が掲載データと合う。リストとカードで件数・順序が一致する。 |
| 上映方式・劇場・都道府県で絞り込み、座席数や相性で並べ替える | 絞り込みと件数が連動し、表示を切り替えても条件が残る。解除して全件に戻せる。 |
| 座席数などの情報アイコンとヘルプを開く | 出典と日付を読める。情報提供・訂正のリンク先と入力済みの劇場名・項目が正しい。確認のための回答は送信しない。 |
| 一覧からシミュレーターを開き、作品とスクリーンの比率を入れ替える | 黒帯とカットの向き・割合が図と一致する。一覧に戻っても選択した条件が残る。 |
| キーボードとタッチで操作 | フィルターや出典を開閉でき、閉じた後に元の操作に戻れる。隣のリンクを誤って押さない。 |
| 代表例の外部リンクを開く | USシネマつくばの劇場名と ADMIX、グランドシネマサンシャイン 池袋の施設案内などで、移動先の館名と内容を目視する。リンク切れと一時的な接続失敗を区別する。 |

## 公開後

マージ後、上の `gh run list` で対象の `headSha` と配信成功を確認する。`gh run list --commit <対象の完全なSHA> --limit 30` で同じコミットの CI を確認する。別の配信が進んだ場合は対象を取り違えないよう再確認する。告知に使う [本番 URL](https://sukuera.munieru.app/) から共通の操作を再実施し、次を確認する。

| 対象 | 期待する結果 |
| --- | --- |
| `/` と `/simulator/` | HTTPS で 200。各ページの canonical と `og:url` が末尾スラッシュ付きの正規 URL。タイトルはページ別で、共有画像と代替テキストは両ページで一致する。 |
| HTTP・GitHub Pages 初期 URL・末尾スラッシュなし | 転送元、各応答のステータス、Location、最終 URL を確認する。クエリを保持し、ループしない。 |
| `/aspect-ratio/` | 旧ページの HTML からブラウザーで `/simulator/` に移動する。 |
| 存在しないパス | HTTP 404 を返す。日本語案内と復帰リンクは [#76](https://github.com/munierujp/sukuera/issues/76) で追跡する。 |
| `robots.txt`・`sitemap.xml` | 200。両ページをクロール可能で、サイトマップは正規 URL の2件のみ。HTML の robots と HTTP の X-Robots-Tag に意図しない noindex がない。 |
| 画像とキャッシュ | [共有画像](https://sukuera.munieru.app/sukuera-ogp.png) が 200、1200×630。対象コミットの PNG と照合し、[SNS での表示](ogp.md)も確認する。両ページと画像の Cache-Control・ETag を控え、再検証時の 304 または更新後の 200 を確認する。 |

### 応答と画像の確認例

リポジトリのルートで実行する。転送履歴は `curl` のヘッダーで確認し、HTML による移動はブラウザーで確認する。

```sh
base=https://sukuera.munieru.app
for url in "$base/" "$base/simulator/" "$base/robots.txt" "$base/sitemap.xml" \
  "$base/sukuera-ogp.png" "$base/unknown-release-check-29/" "$base/aspect-ratio/" \
  'http://sukuera.munieru.app/?format=imax' "$base/simulator?format=imax" \
  'https://munierujp.github.io/sukuera/?format=imax' \
  'https://munierujp.github.io/sukuera/simulator/?format=imax' \
  "$base/index.html?format=imax" "$base/simulator/index.html?format=imax"
do
  printf '\n%s\n' "$url"
  curl -sSL --max-redirs 5 --max-time 20 -D - -o /dev/null "$url"
done
curl -fsS "$base/sukuera-ogp.png" | cmp - public/sukuera-ogp.png
```

再検証では対象 URL に対し `curl -sS -D - -o /dev/null -H 'Cache-Control: no-cache' -H 'If-None-Match: "取得した値"' URL` を実行する。304 は手元のキャッシュとの一致を示す。新しい配信の確認には、対象の変更箇所も通常の再読み込みとキャッシュ無効の両方で確認する。

## 障害時の切り戻し

1. 告知と後続の公開を保留する。対象 SHA、障害のある URL、再現手順、配信ジョブの結果を記録する。配信失敗でも旧版が正常なら、失敗した工程を修正する。一時障害で `main` の内容が正しい場合に限り、`gh workflow run pages.yml --ref main` で再公開する。
2. 新版で一覧が開けない、比較結果に重大な誤りがあるなど、公開済みの変更を戻す場合は、直近の正常な SHA からの差分を調べる。下の例は問題の PR が1件で、スカッシュマージされた場合。未コミットの変更がない状態で、変数の値を実際の SHA に置き換える。

```sh
good=正常な配信のSHA
bad=問題のあるコミットのSHA
git fetch origin main
git log --oneline --first-parent "$good"..origin/main
git switch -c "revert/$bad" origin/main
git revert --no-commit "$bad"
git diff --cached --stat
git diff --cached "$good" --
```

3. 問題の変更が直後の1件だけなら、最後の差分は空になる。後続の正常な変更がある場合はその差分を残す。複数の変更を取り消す場合は依存関係を確認して新しい順に戻す。マージコミットは親を確認し、通常の1コミット用の例をそのまま適用しない。競合で中止するときは `git revert --abort` を使う。
4. `npm ci` と `npm run check` を実行し、障害が解消したことをプレビューで確認する。著者・コミッターを確認してコミットし、ブランチを push してから `gh pr create` で復旧先・原因・確認結果を記載した PR を作成する。CI 成功後にマージする。履歴の強制更新は行わない。
5. 復旧 PR の新しい SHA で Pages が成功したこと、障害の解消と公開後の確認結果を記録する。既に配布した単体 HTML は別途影響を確認する。

## 記録用テンプレート

対象の PR または Issue に残す。実施例は [#29](https://github.com/munierujp/sukuera/issues/29) を参照。

```md
- 確認日時・タイムゾーン、対象 SHA、Pages 実行 URL、直前の正常な SHA
- ブラウザー・実機または画面幅、配色、主要操作、外部リンクの確認先と結果
- URL ごとの HTTP 応答・転送、正規 URL、検索設定、共有画像、キャッシュ
- 未確認項目・不具合と追跡先、公開継続または切り戻しの判断
- 復旧した場合は復旧 PR・配信 SHA・再確認日時と結果
```
