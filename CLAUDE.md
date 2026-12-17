# 生物基礎・化学基礎 実験ラボ

生物基礎と化学基礎（共通テスト対策）の実験系の問題・計算問題と解説を収録し、実験のようすをシミュレーション（Canvas のアニメーション）で再現するWebアプリ。科目は画面上部で切り替える。スマホ・PCのブラウザで動き、PWAとしてオフラインでも使える。

## アプリの構成（学習の流れ）

- ①授業シミュレーション（今の「授業用」、`#lesson-<id>`）：シミュレーションで知識を入れてから解く。授業でも使える。最初に取り組む部分。
- ②問題演習（`#p-<id>`）：①の類似問題（`practice` の版）。直前に知識を入れずに、身についたかを確かめる。①と1対1。
- ③実践解説（`#jk-<id>`）：共通テストでよく出る図・グラフの読み取りを強化する（生物基礎のみ）。「グラフの読み方」を段階的に見てから1問ずつ解く。①と同じく解説つきの入口で、教員も使う。
- ④実践演習（`#je-<id>`）：③の類題（`practice` の版）。先に解き、解答後に「グラフで確かめる」で振り返る。③と1対1。
- ③は①と役割が同じだけで、①とは結び付けない。読み取りの型は `js/subjects.js` の `jissen.skills`。

## 技術

- ビルドなしの静的サイト：HTML / CSS / JavaScript（ES modules）。フレームワーク・外部ライブラリ・CDNは使わない。
- 問題は JSON（科目ごとに `data/bio/`・`data/chem/`）、シミュレーションは Canvas 2D（`js/sims/`）。
- 学習記録はブラウザの localStorage のみ（サーバーなし）。

## 構成

```
index.html, css/style.css   画面の枠とスタイル
js/app.js                   画面の切り替え（#home 問題一覧, #p-<id> 問題（practice の版）, #sims 授業用, #lesson-<id> 授業用ページ（元の問題）, #sim-<id>, #jk ③一覧, #je ④一覧, #record。化学基礎は頭に c- が付く）
js/subjects.js              科目の設定（名前・問題フォルダ・アドレスの頭文字・単元名）
js/answer.js                数値で答える問題の読み取りと答え合わせ
js/text.js                  問題文の記法（**太字**, _{下付き}, ^{上付き}）
js/record.js                学習記録
js/graph.js                 ③④のグラフ（SVG）と段階的な解説
js/sims/lib.js              シミュレーション共通部品
js/sims/registry.js         シミュレーションの一覧（id・題名・単元）
js/sims/<id>.js             各シミュレーション
data/<科目>/index.json      表示する問題ファイルの一覧（一覧は大問→単元→この順）。科目は bio・chem
data/<科目>/<id>.json       問題1つ分
data/bio-jissen/            ③④の問題（index.json と <id>.json）
assets/                     画像・動画・アイコン
scripts/validate.mjs        問題データの検証
scripts/smoke-sims.mjs      シミュレーションの自動テスト
```

## 実行・確認

- 起動：`python3 -m http.server 8000` → http://localhost:8000/ （fetch を使うので file:// では動かない）
- 検証：`node scripts/validate.mjs`（問題データ）、`node scripts/smoke-sims.mjs`（シミュレーションの自動操作）
- 公開：アプリのファイル（js・css・index.html・data）を変えて push するときは `sw.js` の `CACHE` の番号を1つ上げる（上げないとオフライン用の古いファイルが残る）。文書だけの変更では上げない。

## 全体の方針

- 画面の文言・問題・解説は日本語。高校生が読んでわかる言葉で書く。
- 問題はオリジナル。市販・模試の問題文や図をそのまま公開リポジトリに入れない。
- シミュレーションの数値は説明用のモデル。教科書と矛盾しないことを優先する。
