---
paths:
  - "data/bio-glossary/**"
  - "js/glossary.js"
  - "js/glossary-figs.js"
---

# 用語集（data/bio-glossary/・js/glossary\*.js）のルール

書き方のうち機械的に確かめられること（必須の項目・id の重複・読みがひらがなか・図やリンク先があるか・リンク先に語が出てくるか・出どころの語がないか）は `scripts/validate.mjs` が確かめる。ここはそれ以外の決まり。

## 形式

- 小単元ごとに1ファイル、`data/bio-glossary/<小単元id>.json`。`{ id, unit, topic, terms }`。`unit` は `js/subjects.js` の単元名、`topic` は小単元名（一覧の見出し）。一覧は単元の順 → `index.json` の `files` の順 → `terms` の順。
- 1語：必須 `id` `term` `yomi`（ひらがな、検索用） `meaning` `asked`、任意 `aliases`（別の呼び方） `figure` `confusables` `links`。語の id は用語集の中で重複させない（問題の id とは別）。
- `confusables`：`{ id, diff }`（用語集にある語）か `{ name, diff }`（まだない語）。用語集に入れた語を name で書かない（validate が見つける）。2つの語を項目ごとに比べるときは `diff` に表（`|` の行）を書く。
- `links`：`{ problem }`（①授業用と②問題演習へのリンクになる）・`{ jissen }`（③④）・`{ sim }`。その語がリンク先に出てこないとき（関係する内容を見せたいとき）は `word` に、リンク先に出てくる語を書く。

## 内容

- 一問一答・講義の形にしない。意味を隠して思い出させる仕組み（めくる・隠す・クイズ）を入れない（2026-12-18 ゆうさん）。
- `meaning` は1〜2文。高校生が教科書と照らして読める言葉で、教科書と矛盾しないこと。「〜はすべて」「必ず」などの言い切りは例外がないか確かめる。
- `asked` は共通テストでどう問われるか（よく組み合わされる語、ねらわれる区別、計算や読み取りの形）を1〜2文。模試・試験の名前、年度、「〜年に出た」は書かない（出どころはこのプロジェクトのファイル kyoutsu-kiso/glossary-notes.md に控える）。
- 文・図・例はすべてオリジナル。教科書・参考書・模試の文をそのまま写さない。
- 語を選ぶ順：模試でアプリに抜けていた語 → 模試・過去問に出た語 → 教科書の範囲の残り（候補の一覧は kyoutsu-kiso/glossary-notes.md）。

## 図（js/glossary-figs.js）

- 言葉だけで伝わりにくい語にだけ付ける。図はコードで描く SVG（画像ファイルは使わない）。viewBox の幅は 360、文字は 13 以上。
- 図ごとに `title`（図の下に出す1文）を書き、`aria-label` で図の中身を言葉で書く。
