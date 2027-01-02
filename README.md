[![build](https://github.com/munierujp/sukuera/actions/workflows/build.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/build.yml)
[![test](https://github.com/munierujp/sukuera/actions/workflows/test.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/test.yml)
[![test-e2e](https://github.com/munierujp/sukuera/actions/workflows/test-e2e.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/test-e2e.yml)
[![typecheck](https://github.com/munierujp/sukuera/actions/workflows/typecheck.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/typecheck.yml)
[![eslint](https://github.com/munierujp/sukuera/actions/workflows/eslint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/eslint.yml)
[![secretlint](https://github.com/munierujp/sukuera/actions/workflows/secretlint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/secretlint.yml)
[![stylelint](https://github.com/munierujp/sukuera/actions/workflows/stylelint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/stylelint.yml)
[![markuplint](https://github.com/munierujp/sukuera/actions/workflows/markuplint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/markuplint.yml)
[![lockfile-lint](https://github.com/munierujp/sukuera/actions/workflows/lockfile-lint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/lockfile-lint.yml)
[![actionlint](https://github.com/munierujp/sukuera/actions/workflows/actionlint.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/actionlint.yml)
[![lighthouse](https://github.com/munierujp/sukuera/actions/workflows/lighthouse.yml/badge.svg)](https://github.com/munierujp/sukuera/actions/workflows/lighthouse.yml)

# スクエラ

映画館のスクリーン選びに

IMAX・Dolby Cinema・ScreenX・4DX・ULTRA 4DX・MX4DなどのPLF（プレミアム・ラージ・フォーマット）を中心に、全国の映画館のスクリーンのサイズやアスペクト比、座席数、音響、特殊演出などを比較できます。見え方シミュレーターでは、作品とスクリーンの比率を選んで、黒帯の位置や映像がカットされる範囲を確認できます。

Dolby Vision+Atmosのスクリーンも掲載しています。劇場や上映方式で絞り込めるほか、作品の縦横比を指定すると、正面スクリーンに映したときの黒帯とカットの割合を試算できます。

[スクリーン一覧](https://sukuera.munieru.app/) · [見え方シミュレーター](https://sukuera.munieru.app/simulator/) · [ヘルプ](https://sukuera.munieru.app/help/)

## ScreenXで絞り込んだ例

<img src="docs/screenshots/list.png" width="660" alt="PCのテーブル表示で複数の劇場の正面スクリーン比率や側面スクリーン方式を比較する画面">
<img src="docs/screenshots/cards.png" width="200" alt="スマホのカード表示で劇場ごとに座席数や正面スクリーン比率を確認する画面">

## 情報提供・訂正・不具合報告

劇場やスクリーンに関する情報提供、掲載内容の訂正、サイトの不具合報告を、次の Google フォームで受け付けています。ログインは不要です。回答は非公開で、メールアドレスは収集しません。氏名や予約番号などの個人情報は入力しないでください。

- [情報提供](https://docs.google.com/forms/d/e/1FAIpQLSfp_zPQS3mape5NCdTwFqzhL86SXEn2PjX44R8wSpbNOzTpHg/viewform) — 未確認の項目、新しい設備、未掲載の劇場・スクリーン
- [掲載情報の訂正](https://docs.google.com/forms/d/e/1FAIpQLSepqrGvpcRC1SGj3mfztzWD1DzBVmu3uHnLX_gSIjknoRxuiw/viewform) — 座席数やスクリーン比率などの誤り
- [不具合報告](https://docs.google.com/forms/d/e/1FAIpQLScX5puNfoSlEt_ayt93AHjQW8ysrpYBRibG74xHWah4QfjUBg/viewform) — スクエラの表示や操作に関する問題

スクエラのヘルプにある[「情報提供・訂正」](https://sukuera.munieru.app/help/#report)と[「不具合報告」](https://sukuera.munieru.app/help/#bug-report)からもフォームを選べます。各項目の出典では「情報提供」「誤りを報告」から該当するフォームが直接開きます。劇場名・スクリーン・上映方式・対象項目が入力され、訂正の場合は現在の掲載内容も入ります。

## 開発・参加方法

| 作業 | ガイド |
| --- | --- |
| 手元で動かす | [環境構築・起動・ビルド・CSV 出力](docs/development.md) |
| 掲載情報を追加・訂正する | [劇場データの編集方法](data/README.md) · [都道府県別の劇場ファイル](data/theaters) |
| 表示や操作を変える | [画面設計と編集箇所](docs/design.md) · [共有画像とアイコン](docs/ogp.md) |
| 動作や性能を確認する | [テストと検査・Lighthouse 計測](docs/testing.md) |
| 変更を提出する | [プルリクエストの手順](CONTRIBUTING.md) · [AI エージェント向けの作業手順](AGENTS.md) |
| 本番に反映する | [GitHub Pages への公開・復旧・リリース](docs/deployment.md) |

## ライセンス

[MIT License](LICENSE)

第三者の著作物、商標等に関する権利は、それぞれの権利者に帰属します。公開サイトでは `comparison/LICENSE.txt` に表記を収録し、HTML コメントに参照先を記載しています。

映画.comとシネファボのファビコン、XとGitHubのロゴは、リンク先を示すために使用しています。スクエラの MIT ライセンスはこれらのアイコンの利用を許諾するものではありません。素材を再利用するときは [映画.comの利用規約](https://eiga.com/info/kiyaku/)、[シネファボの利用規約](https://cinefav.com/terms)、[Xのブランドガイド](https://about.x.com/en/who-we-are/brand-toolkit)、[GitHubのロゴガイド](https://brand.github.com/foundations/logo) を確認してください。
