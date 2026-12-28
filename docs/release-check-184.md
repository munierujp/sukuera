# 正式リリース前の掲載情報の照合

2026年12月28日、[対象コミット 8d38803](https://github.com/munierujp/sukuera/tree/8d388034f4b392c5e4f180681a1c63c7edd9917c) と、本変更で単位を修正した公開用ビルドを比較した。[Issue #184](https://github.com/munierujp/sukuera/issues/184) の確認記録。

## 表示と絞り込み

Chromeでテーブル（1440px幅）とカード（390px幅）をそれぞれ末尾までスクロールし、全176スクリーンから対象を抽出した。劇場名・スクリーン名・項目名で [劇場データ](../data/theaters) と突き合わせた。修正後は両表示とも次の242項目が一致した。

| 項目 | 対象 | 確認結果 |
| --- | ---: | --- |
| 正面スクリーンサイズ | IMAX 66件 | 寸法46件の幅・高さ・概算表記と単位が一致。未確認20件に単位は付かない。 |
| 側面スクリーン方式 | ScreenX・ULTRA 4DX 28件 | 新型7件、旧型2件、未確認19件。 |
| 雨・雪 | 4DX・ULTRA 4DX・MX4D 74件ずつ | 対応・非対応・未確認の表示を照合。さらに4Dに切り替え、雪を1区分ずつ単独で選択した。対応48件・非対応21件・未確認5件の各劇場とスクリーンが一致した。 |

テーブルで寸法の単位「m」が抜けていた。カードだけで補っていた処理を共通化し、[ブラウザーテスト](../checks/results.mjs) に仙台・池袋・日本橋の表示例を追加した。劇場データの訂正はなく、掲載値・日付・劇場データの更新履歴は変更していない。

## 出典ダイアログと原資料

次の8項目は両表示で出典を開き、劇場・スクリーン、表示値、日付の種類、発信元ラベル、リンク先を照合した。日付は各データに記録された最終確認日（checkedAt）または最終調査日（researchedAt）を示す。

| 劇場・スクリーン | 項目と表示 | ダイアログの日付 | 発信元と確認内容 |
| --- | --- | --- | --- |
| [TOHOシネマズ仙台 6](../data/theaters/04-miyagi/toho-sendai.json) | IMAX 17.0×9.2 m | 最終確認日 2026-12-25 | [個人・映画.comの菊千代さんの比較](https://eiga.com/movie/78568/review/04741164/)の仙台の行と一致。IMAXデジタル時の資料に基づく参考値で、[前回の調査](imax-size-127.md)と同様に現行の幕の寸法は裏付けられない。 |
| [グランドシネマサンシャイン池袋 12](../data/theaters/13-tokyo/grand-cinema-sunshine-ikebukuro.json) | IMAX 25.8×18.9 m | 最終確認日 2026-12-25 | [公式・シネマサンシャイン](https://www.cinemasunshine.co.jp/theater/gdcs/floor-guide/)の幅25.8 m、高さ18.9 mと一致。 |
| [TOHOシネマズ日本橋 7](../data/theaters/13-tokyo/toho-nihonbashi.json) | IMAX 未確認 | 最終調査日 2026-12-25 | [公式・TOHOシネマズ](https://www.tohotheater.jp/theater/073/institution.html)の7番はIMAXレーザーと記載。幅・高さの記載はない。 |
| [109シネマズ富谷 1](../data/theaters/04-miyagi/109cinemas-tomiya.json) | ScreenX 新型 | 最終確認日 2026-12-28 | [公式・東急レクリエーション](https://prtimes.jp/main/html/rd/p/000000515.000001956.html)が側面のスクリーン素材と投影機の改良を説明。[新型の判定条件](screenx-2026-12-28.md)と一致。 |
| [USシネマつくば ADMIX](../data/theaters/08-ibaraki/us-cinemas-tsukuba.json) | ScreenX 未確認 | 最終調査日 2026-12-28 | [公式・USシネマ](https://uscinemas.jp/admixscreenx/)で左右への投影を確認。素材と投影機の仕様は不明。[個人・Xの全国比較](https://x.com/pen_oomi/status/2102097779212669084)はリンクとラベルを確認したが、HTTP 403で本文と添付資料は未確認。 |
| [109シネマズ富谷 3](../data/theaters/04-miyagi/109cinemas-tomiya.json) | 4DX 雨 対応 | 最終確認日 2026-12-27 | [公式・東急レクリエーション](https://prtimes.jp/main/html/rd/p/000000194.000001956.html)の導入発表に雨を記載。現在の稼働状況は未確認と画面にも表示。 |
| [109シネマズ富谷 3](../data/theaters/04-miyagi/109cinemas-tomiya.json) | 4DX 雪 未確認 | 最終調査日 2026-12-27 | [公式・導入発表](https://prtimes.jp/main/html/rd/p/000000194.000001956.html)に雪がある一方、[個人・ゼストシステムの鑑賞記](https://www.zest-system.com/leader-blog/映画館語り/)は雪なしと報告。雪の未確認だけに該当。 |
| [USシネマつくば 4](../data/theaters/08-ibaraki/us-cinemas-tsukuba.json) | 4DX 雪 非対応 | 最終確認日 2026-12-27 | [公式・USシネマの効果表](https://uscinemas.jp/4dx作品の効果について-2/)で雪は対象外を示すグレー。雪の非対応だけに該当。 |
