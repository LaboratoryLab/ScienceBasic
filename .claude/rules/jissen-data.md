---
paths:
  - "data/bio-jissen/**"
  - "js/graph.js"
---

# ③実践解説・④実践演習（data/bio-jissen/・js/graph.js）のルール

①②の問題データのルール（problem-data.md）のうち、形式・本文の記法・正解の散らし方・`number` の書き方・オリジナルであること・`source` は同じ。違うところだけ書く。

## 形式

- 1問1ファイル、`data/bio-jissen/<id>.json`。一覧は `index.json` の `files` の順。id は①②の問題とも重複させない（記録が混ざる）。
- ファイル直下が③実践解説（`#jk-<id>`、記録 `lesson:<id>`）、`practice` が④実践演習の類題（`#je-<id>`、記録 `<id>`）。③と④は1対1。
- 必須：`id` `title` `unit` `skills` `experiment` `source` `difficulty` `graphs` `leadGraphs` `guide` `lead` `questions` `commentary` `practice`。`simulations` `daimon` `parent` `media` は書かない。
- `skills` は読み取りの型の番号（`js/subjects.js` の `jissen.skills`）。1問に複数書いてよい。番号は作問・集計用。型は一覧画面には出さず（タグも型の絞り込みも置かない）、問題を開いたページにだけ型の名前を出す。「型1」などの番号はどこにも出さない（問題文・解説にも書かない。validate が見つける）。
- `practice` に書けるのは `title` `experiment` `graphs` `leadGraphs` `lead` `questions` `commentary` `points`。`guide` は③だけ。

## グラフ（graphs）

- `{ id, title, kind, x, y, series }`。kind は `line`・`scatter`・`bar`・`hist`。軸は `{ label, min, max, step, minor }`（bar の横軸は `categories`）。系列は `{ name, points: [[x, y]...] }`（bar・hist は `values`）。`ref: true` は灰色の破線の参考線。`legend: false` は凡例に出さない（系列が1つだけのヒストグラムなど）。
- 値はすべてオリジナル。読み取らせる値は主な目盛りか `minor` の細い線の上に置く（スマホで読めるように）。目盛りは1軸12本まで。
- 図はコードで描く（SVG）。画像ファイルは使わない。文字は12px以上（描き手が幅に合わせて描き直す）。
- `leadGraphs` はリード文の下に出す図。問の中に出す図は `questions[].graphs`。
- 並べ方（2026-12-17 決定）：グラフは横に並べ、段階的な解説の説明と「前へ・次へ」はその下。広い画面では2〜3枚を1行に（4枚以上は2列）、箱が画面と「大きく表示」の枠に収まる高さで描く。スマホでは1枚ずつ横にめくり、強調のあるグラフへ自動でめくる。縦に積んで画面からはみ出す並べ方には戻さない。
- 本文・解説では図を「図1」「図2」と呼び、「上の図」「左右」など並べ方に頼る言い方をしない（画面の幅で並びが変わる）。
- 読み取りの決まりは問題文に書く：割合の増減や差を「%」で言うときは割合どうしの差であること、端数の処理、細胞数が時間に比例するなどの仮定、考えない要素（成長など）。生徒が2通りに読めないようにする。
- 「以下・未満」「〜年目」の境目にちょうど点を置かない。判定が境目の点1つだけで決まる選択肢は作らない。
- 仮説の問は、仮説を「〜だけが原因である」まで言い切り、仮説に合う選択肢が1つに決まるようにする。
- 仮説から結果のグラフを選ぶ問は `choiceGraphs: { base, options: [{ series }] }`（`choices` は書かない）。base に参考線を入れ、各選択肢の系列を足す。

## 段階的な解説

- `guide`（③の「グラフの読み方」）：答えを言わずに、軸・凡例・線の追い方・比べ方を1段階ずつ示す。
- `questions[].walkthrough`（全問に必須）：解答後に出る「グラフで確かめる」。1段階に1つの読み取りを書き、`marks` で強調する（`series`・`vline`・`hline`・`point`・`xband`・`yband`・`line`・`text`・`bar`）。誤りの選択肢がグラフのどこで否定されるかも段階に入れる。
- 各段階の `graphs` は省くと前の段階と同じ。`marks` の `graph` は省くとその段階の最初のグラフ。`point` の y を省くときは系列の測定点にする（検証される）。
