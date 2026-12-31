# ScreenX・ULTRA 4DXの面数と側面の角度

2026年12月31日、掲載中の28スクリーンを点検しました。両方が未確認だった17館のうち9館で面数を追加し、プレミアム新宿では角度も追加しました。残る8館では両方とも未確認です。

| 面数 | 直角 | 鈍角 | 角度未確認 | 計 |
| --- | ---: | ---: | ---: | ---: |
| 3面 | 6 | 3 | 5 | 14 |
| 5面 | 1 | 1 | 4 | 6 |
| 面数未確認 | 0 | 0 | 8 | 8 |
| 計 | 7 | 4 | 17 | 28 |

## 判定方法

[スクリーン配置の判定](../data/README.md#スクリーン配置の判定)に沿って、左右の投影面が途中で向きを変えるかを調べました。左右各1面なら正面を含めて3面、両側に斜めの面を挟む場合は5面です。5面の角度は、斜めの面を過ぎた先で左右が平行に続くか、後方ほど広がるかで区別します。

共通の宣伝画像や上映方式の説明にある「3面」だけでは、個別の劇場の面数は分かりません。写真では継ぎ目に加え、天井や下端との境界で投影面の向きが変わるかを見ました。遠近感や座席の並び、室内の外枠だけから角度は決めていません。写真や鑑賞記を根拠とする分類には公式確認マークを付けていません。

館名のリンクから、対象室の出典と確認日を参照できます。資料は調査時点のもので、改装後の状況と異なる場合があります。

## 今回追加した9館

| 劇場 | 室 | 上映方式 | 面数 | 角度 | 根拠・未確認の理由 |
| --- | --- | --- | --- | --- | --- |
| [109シネマズ富谷](../data/theaters/04-miyagi/109cinemas-tomiya.json) | 1 | ScreenX | 5面 | 未確認 | 点灯時と上映時の写真で、正面の両端と左右の黒い縦枠の間に短い斜めの面があり、枠の先で天井と投影面の境界が折れています。 [面数と角度・現地の記録](https://s-style.machico.mu/pickup/37834) |
| [109シネマズプレミアム新宿](../data/theaters/13-tokyo/109cinemas-premium-shinjuku.json) | 6 | ScreenX | 3面 | 直角 | 所沢の5面と見比べた鑑賞記に、プレミアム新宿は3面と明記されています。シアター6の鑑賞者が、左右のスクリーンは正面に対して直角に見えたと報告しています。実測値ではありません。 [プレミアム新宿の鑑賞記](https://note.com/mm1326/n/n202ca3a9022e)・[面数と角度・現地の記録](https://note.com/leach_mrs/n/ndfcd8bf03788) |
| [109シネマズ名古屋](../data/theaters/23-aichi/109cinemas-nagoya.json) | 5 | ScreenX | 3面 | 未確認 | シアター5の鑑賞写真と内覧写真を照合すると、正面の両端から客席に沿って左右各1面が続いています。 [面数と角度・現地の記録](https://meieki.keizai.biz/photoflash/5765/)・[シアター5の正面・鑑賞写真](https://note.com/akame0048/n/ne17559073d00) |
| [T・ジョイ京都](../data/theaters/26-kyoto/tjoy-kyoto.json) | 9 | ScreenX | 3面 | 未確認 | シアター9の内覧記事と写真では、正面の両端から左右各1面が後方に続いています。 [面数と角度・現地の記録](https://www.cinra.net/article/202406-tjoykyoto_hrtkzm/gallery) |
| [109シネマズ箕面](../data/theaters/27-osaka/109cinemas-minoh.json) | 6 | ScreenX | 5面 | 未確認 | 内覧写真では正面の両端と客席側の間に短い斜めの面が左右にあります。鑑賞記でも両角を補う面を含めて5面と紹介されています。 [面数と角度・現地の記録](https://gigazine.net/news/20230718-109-cinemas-minoh-screenx/)・[箕面の両角のスクリーン・鑑賞記](https://note.com/lul2pipi/n/naf342ca65476) |
| [アースシネマズ姫路](../data/theaters/28-hyogo/earth-cinemas-himeji.json) | 4 | ULTRA 4DX | 3面 | 未確認 | 旧称4DX SCREEN時の場内写真で、正面の両端から左右各1面が客席に沿って続いています。 [面数と角度・現地の記録](https://trga.psumega.net/archives/2749) |
| [109シネマズ広島](../data/theaters/34-hiroshima/109cinemas-hiroshima.json) | 5 | ScreenX | 3面 | 未確認 | 内覧時の正面・側面・後方の写真で、正面の両端から左右各1面が後方まで続いています。 [面数と角度・現地の記録](https://tabetainjya.com/archives/nisiku2/screen-x/) |
| [シネマサンシャイン エミフルMASAKI](../data/theaters/38-ehime/cinema-sunshine-emifull-masaki.json) | 7 | ScreenX | 5面 | 未確認 | 正面からの写真で両端に斜めの面があり、横からの写真でも非常口の上で投影面の向きが変わっています。正面と左右各2面を数えました。 [面数と角度・現地の記録](https://s-imanani.com/blog/?p=64864)・[館別設備・音響・公式寸法](https://www.cinemasunshine.co.jp/theater/masaki/floor-guide/) |
| [ユナイテッド・シネマ福岡ももち](../data/theaters/40-fukuoka/unitedcinemas-fukuoka-momochi.json) | 7 | ScreenX | 3面 | 未確認 | シアター7の施工事例で左右の壁が後方まで各1面で続くことを確認し、導入記事の正面写真と照合しました。 [面数と角度・現地の記録](https://fukuoka-times.jp/markis-screenx/)・[コトブキシーティング・シアター7の施工写真](https://www.kotobuki-seating.co.jp/projects/list/detail.html?pdid1=00971) |

## 面数・角度ともに未確認の8館

| 劇場 | 室 | 上映方式 | 面数 | 角度 | 根拠・未確認の理由 |
| --- | --- | --- | --- | --- | --- |
| [USシネマつくば](../data/theaters/08-ibaraki/us-cinemas-tsukuba.json) | ADMIX | ScreenX | 未確認 | 未確認 | 公式の「3面」は上映方式の説明です。つくばのADMIXで正面の両端に斜めの面があるかは分かりません。 [面数と角度・公式施設案内](https://uscinemas.jp/admixscreenx/)・[施設レビュー・つくば](https://monorico.net/?p=23075) |
| [ユナイテッド・シネマ テラスモール松戸](../data/theaters/12-chiba/unitedcinemas-matsudo.json) | 5 | ScreenX | 未確認 | 未確認 | スクリーン5の座席図には正面の線だけがあり、左右の投影面の境界は描かれていません。 [面数と角度・参考の座席図](https://www.unitedcinemas.jp/matsudo/seat/05.html)・[公式](https://www.unitedcinemas.jp/matsudo/about_facilities.html) |
| [横浜ブルク13](../data/theaters/14-kanagawa/yokohama-burg13.json) | 12 | ScreenX | 未確認 | 未確認 | スクリーン12の鑑賞写真には正面と左右の一部が写っていますが、側面の途中で向きが変わるかは分かりません。 [面数と角度・現地の記録](https://buminchan.net/attack-on-titan-screenx-review-2026/) |
| [シネマサンシャインかほく](../data/theaters/17-ishikawa/cinema-sunshine-kahoku.json) | 2 | ScreenX | 未確認 | 未確認 | 体験会の記事で左右の壁への投影は確認できますが、正面との間に斜めの投影面があるかは分かりません。 [体験会の取材・壁への直接投影](https://www.weekend-kanazawa.com/entry/2018/11/10/090000)・[面数と角度・劇場案内](https://www.cinemasunshine.co.jp/theater/kahoku/)・[館別設備・音響・公式寸法](https://www.cinemasunshine.co.jp/theater/kahoku/floor-guide/) |
| [109シネマズ明和](../data/theaters/24-mie/109cinemas-meiwa.json) | 7 | ScreenX | 未確認 | 未確認 | シアター7の座席図には正面の曲線のみが描かれています。施設案内のイメージ画像からは、左右の面数を特定できません。 [面数と角度・公式施設案内](https://109cinemas.net/meiwa/establishment.html) |
| [シネマサンシャイン下関](../data/theaters/35-yamaguchi/cinema-sunshine-shimonoseki.json) | 7 | ScreenX | 未確認 | 未確認 | かほくと合同の導入発表は上映方式を紹介しています。下関のスクリーン7で左右が途中で折れるかは分かりません。 [ScreenXの導入発表](https://prtimes.jp/main/html/rd/p/000000007.000024925.html)・[面数と角度・劇場案内](https://www.cinemasunshine.co.jp/theater/shimonoseki/)・[館別設備・音響・公式寸法](https://www.cinemasunshine.co.jp/theater/shimonoseki/floor-guide/) |
| [TOHOシネマズ熊本サクラマチ](../data/theaters/43-kumamoto/toho-kumamoto-sakuramachi.json) | 9 | ScreenX | 未確認 | 未確認 | 施設紹介のScreenX画像は他館でも使われているイメージです。スクリーン9の正面と側面のつなぎ方は確認できません。 [面数と角度・劇場案内](https://www.tohotheater.jp/theater/083/institution.html) |
| [ローソン・ユナイテッドシネマ PARCO CITY 浦添](../data/theaters/47-okinawa/unitedcinemas-urasoe.json) | 7 | ScreenX | 未確認 | 未確認 | スクリーン7の座席図は正面だけを青線で示しています。左右の投影面の数は分かりません。 [面数と角度・参考の座席図](https://www.unitedcinemas.jp/urasoe/seat/07.html)・[浦添の体験記](https://tanamon.hatenablog.jp/entry/2019/06/28/154443) |

## 既存の記録を維持した11館

| 劇場 | 室 | 上映方式 | 面数 | 角度 | 根拠・未確認の理由 |
| --- | --- | --- | --- | --- | --- |
| [ローソン・ユナイテッドシネマ札幌](../data/theaters/01-hokkaido/unitedcinemas-sapporo.json) | 6 | ScreenX | 3面 | 鈍角 | 公式座席図で、正面の両端から伸びる太い線の間隔が後方ほど広がっています。 [側面の角度・公式座席図](https://www.unitedcinemas.jp/sapporo/seat/06.html) |
| [T・ジョイ エミテラス所沢](../data/theaters/11-saitama/tjoy-emiterrace-tokorozawa.json) | 3 | ScreenX | 5面 | 鈍角 | 公式バーチャルツアーでは正面と左右各2面の計5面で、斜めの面から先も客席後方ほど左右の間隔が広がっています。 [施設案内からシアター3のバーチャルツアー](https://tjoy.jp/t-joy_emiterrace_tokorozawa/facilities) |
| [T・ジョイ蘇我](../data/theaters/12-chiba/tjoy-soga.json) | 6 | ScreenX | 3面 | 鈍角 | スクリーン6のM列での鑑賞記に、正面と左右の面が鈍角をなすとの記録があります。 [側面の角度・現地の記録](https://www.cinefav.com/user_page/86) |
| [109シネマズグランベリーパーク](../data/theaters/13-tokyo/109cinemas-grandberry-park.json) | 8 | ULTRA 4DX | 3面 | 直角 | 平面図では左右のスクリーンが正面とほぼ直角に並び、客席後方まで間隔が一定です。 [4館の投影範囲・場内配置図（@onlooks_sa）](https://x.com/onlooks_sa/status/2138258492100358619) |
| [グランドシネマサンシャイン池袋](../data/theaters/13-tokyo/grand-cinema-sunshine-ikebukuro.json) | 4 | ULTRA 4DX | 3面 | 直角 | ULTRA 4DXの鑑賞記に、左右の面が正面に対して直角との記述があります。 [側面の角度・現地の記録](https://note.com/kachi2_namako/n/n4ee5d6bc40db) |
| [TOHOシネマズ池袋](../data/theaters/13-tokyo/toho-ikebukuro.json) | 10 | ScreenX | 5面 | 未確認 | スクリーン10の取材記事と鑑賞記の両方で、5面構成と紹介されています。 [ギズモード・ジャパンの取材記事](https://www.gizmodo.jp/article/screenx-with-dolby-atmos/)・[むぎ太郎さんの鑑賞記](https://note.com/mugitarotaro_/n/nd3b0e5c82139) |
| [ユナイテッド・シネマ アクアシティお台場](../data/theaters/13-tokyo/unitedcinemas-odaiba.json) | 13 | ScreenX | 3面 | 直角 | 平面図では左右のスクリーンが正面とほぼ直角に並び、客席後方まで間隔が一定です。現地での鑑賞記が3面の配置をコの字と表現しています。 [側面の角度・現地の記録](https://filmarks.com/movies/103093/reviews/213674292)・[4館の投影範囲・場内配置図（@onlooks_sa）](https://x.com/onlooks_sa/status/2138258492100358619) |
| [109シネマズ川崎](../data/theaters/14-kanagawa/109cinemas-kawasaki.json) | 1 | ScreenX | 5面 | 直角 | 平面図では左右のスクリーンが途中で曲がり、客席側では正面とほぼ直角に並びます。 [4館の投影範囲・場内配置図（@onlooks_sa）](https://x.com/onlooks_sa/status/2138258492100358619) |
| [109シネマズゆめが丘](../data/theaters/14-kanagawa/109cinemas-yumegaoka.json) | 8 | ScreenX | 3面 | 直角 | 平面図では左右のスクリーンが正面とほぼ直角に並び、客席後方まで間隔が一定です。 [4館の投影範囲・場内配置図（@onlooks_sa）](https://x.com/onlooks_sa/status/2138258492100358619) |
| [シネマサンシャインららぽーと沼津](../data/theaters/22-shizuoka/cinema-sunshine-lalaport-numazu.json) | 4 | ULTRA 4DX | 3面 | 直角 | 旧称「4DX Screen」での鑑賞記に、左右のスクリーンが直角との記述があります。 [側面の角度・現地の記録](https://higacythm.com/impression/cinema/4dx-screen-experience-at-numazu/) |
| [ローソン・ユナイテッドシネマ キャナルシティ13](../data/theaters/40-fukuoka/unitedcinemas-canal-city13.json) | 7 | ScreenX | 3面 | 鈍角 | 公式座席図で、青い左右のスクリーン線が客席後方に向かって開いています。 [側面の角度・公式座席図](https://www.unitedcinemas.jp/canalcity/seat/07.html) |
