# 生物基礎・化学基礎 実験ラボ

生物基礎と化学基礎（共通テスト対策）の実験系の問題・計算問題と解説を収録し、実験のようすをシミュレーション（Canvas のアニメーション）で再現するWebアプリ。科目は画面上部で切り替える。スマホ・PCのブラウザで動き、PWAとしてオフラインでも使える。

## 技術

- ビルドなしの静的サイト：HTML / CSS / JavaScript（ES modules）。フレームワーク・外部ライブラリ・CDNは使わない。
- 問題は JSON（科目ごとに `data/bio/`・`data/chem/`）、シミュレーションは Canvas 2D（`js/sims/`）。
- 学習記録はブラウザの localStorage のみ（サーバーなし）。

## 構成

```
index.html, css/style.css   画面の枠とスタイル
js/app.js                   画面の切り替え（#home 問題一覧, #p-<id> 問題（practice の版）, #sims 授業用, #lesson-<id> 授業用ページ（元の問題）, #sim-<id>, #record。化学基礎は頭に c- が付く）
js/subjects.js              科目の設定（名前・問題フォルダ・アドレスの頭文字・単元名）
js/answer.js                数値で答える問題の読み取りと答え合わせ
js/text.js                  問題文の記法（**太字**, _{下付き}, ^{上付き}）
js/record.js                学習記録
js/sims/lib.js              シミュレーション共通部品
js/sims/registry.js         シミュレーションの一覧（id・題名・単元）
js/sims/<id>.js             各シミュレーション
data/<科目>/index.json      表示する問題ファイルの一覧（一覧は大問→単元→この順）。科目は bio・chem
data/<科目>/<id>.json       問題1つ分
assets/                     画像・動画・アイコン
scripts/validate.mjs        問題データの検証
scripts/smoke-sims.mjs      シミュレーションの自動テスト
```

## 実行・確認

- 起動：`python3 -m http.server 8000` → http://localhost:8000/ （fetch を使うので file:// では動かない）
- 検証：`node scripts/validate.mjs`（問題データ）、`node scripts/smoke-sims.mjs`（シミュレーションの自動操作）

## 全体の方針

- 画面の文言・問題・解説は日本語。高校生が読んでわかる言葉で書く。
- 問題はオリジナル。市販・模試の問題文や図をそのまま公開リポジトリに入れない。
- シミュレーションの数値は説明用のモデル。教科書と矛盾しないことを優先する。
