// 用語集（知識の確認）。語のデータは科目ごとのフォルダ（js/subjects.js の glossary.dir）に、小単元ごとのファイルで置く。
// 一覧（#yg）は単元 → 小単元 → ファイルの順。語のページは #yg-<語のid>。
// 語のページは共通テスト方式の4択の問だけで始まり（選択肢を選ぶとその場で正誤と解説が出る）、全問答えると、その語のまとめ（各問の point）と
// 紛らわしい語のまとめ（brief）が出る（語に table があれば、そのあとに一覧の表）。
// 答えは js/record.js に残し、次に開いたときも答え・解説・まとめをそのまま出す。「やり直す」のあとも、解説とまとめは折りたたみで開ける。ここは画面の文字列づくりと検索だけ。読み込み・画面の切り替えは js/app.js。
import { blocks, inline, escapeHtml, circled } from "./text.js";

// 検索用に表記をそろえる：全角英数→半角、大文字→小文字、カタカナ→ひらがな、空白を除く
export function normalize(s) {
  return String(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, "");
}

// 語が検索語に当てはまるか（語・読み・別名・ひとことの説明のどれかに含まれる）
export function matches(t, q) {
  if (!q) return true;
  return [t.term, t.yomi, ...(t.aliases || []), t.brief].some((s) => normalize(s).includes(q));
}

// 一覧の1行
export function termRow(t, href) {
  return `<li data-term="${escapeHtml(t.id)}">
      <a class="gl-row" href="${href}">
        <span class="gl-head"><span class="gl-term">${inline(t.term)}</span><span class="gl-yomi">${escapeHtml(t.yomi)}</span><span class="gl-count">${t.questions.length}問</span></span>
        <span class="gl-meaning">${inline(t.brief)}</span>
      </a>
    </li>`;
}

// 1問（4択）。選択肢を選んだ時点で答え合わせし、結果は .result に入る
export function glossaryQuestionHtml(t, q, i) {
  return `
    <div class="question" data-qi="${i}">
      <div class="q-head"><span class="q-label">問${i + 1}</span> ${inline(q.stem)}</div>
      <ul class="choices">
        ${q.choices
          .map(
            (c, k) => `
          <li><label>
            <input type="radio" name="gl-${escapeHtml(t.id)}-${i}" value="${k}">
            <span class="num">${circled(k + 1)}</span>
            <span>${inline(c.text)}</span>
          </label></li>`,
          )
          .join("")}
      </ul>
      <details class="gl-past" hidden><summary>前に解いた問の解説を見る</summary><div class="gl-past-body"></div></details>
      <div class="result" hidden></div>
    </div>`;
}

// about（誤りの選択肢が何の説明か、example なら何の代表例か）：用語集の語ならその語へのリンク、それ以外は名前のまま
function aboutHtml(about, byId, hrefOf) {
  const other = byId.get(about);
  return other ? `<a href="${hrefOf(other.id)}">${inline(other.term)}</a>` : inline(about);
}

// 記録用の目印（文の短いハッシュ）。問や選択肢の順を入れかえても、文が同じなら同じ目印になる
export function markOf(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h.toString(36);
}

// 答え合わせの結果と、4つの選択肢それぞれの解説。
// past：前に解いた問の解説を、解き直す前に開くとき（picked は前回の答え。選択肢の文が変わっていて不明なら -1）
export function glossaryResultHtml(q, picked, byId, hrefOf, past = false) {
  const ans = q.choices.findIndex((c) => c.ok);
  const ok = picked === ans;
  const rows = q.choices
    .map((c, k) => {
      const mark = c.ok ? `<span class="gl-ok">正</span>` : `<span class="gl-ng">誤</span>`;
      const about = !c.ok && c.about ? `${aboutHtml(c.about, byId, hrefOf)}の${c.example ? "代表例" : "説明"}。` : "";
      return `<li><span class="num">${circled(k + 1)}</span>${mark}<span>${about}${c.why ? inline(c.why) : c.ok ? "正しい。" : ""}</span></li>`;
    })
    .join("");
  const verdict = past
    ? `<p class="verdict">正解は${circled(ans + 1)}${picked >= 0 ? `（前回は${circled(picked + 1)}を選んで${ok ? "正解" : "不正解"}）` : ""}</p>`
    : `<p class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}　正解は${circled(ans + 1)}</p>`;
  return `${verdict}
    <ul class="gl-explain">${rows}</ul>`;
}

// まとめのあとの一覧の表（同じ小単元の語で共有する。例：樹林と代表的な樹木）
function tableHtml(tb) {
  return `
    <h2>${inline(tb.title)}</h2>
    ${tb.facts ? `<dl class="gl-confs">${tb.facts.map(([k, v]) => `<div><dt>${inline(k)}</dt><dd>${inline(v)}</dd></div>`).join("")}</dl>` : ""}
    <div class="table-wrap"><table class="data">
      <thead><tr>${tb.headers.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead>
      <tbody>${tb.rows.map((r) => `<tr>${r.map((c, k) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
}

// 全問を答え合わせしたあとのまとめ：その語（各問の point）と、紛らわしい語それぞれ（brief）
export function glossarySummaryHtml(t, byId, hrefOf) {
  const confs = (t.confusables || []).map((c) => {
    const other = c.id ? byId.get(c.id) : null;
    return other
      ? { name: `<a href="${hrefOf(other.id)}">${inline(other.term)}</a>`, brief: other.brief }
      : { name: inline(c.name), brief: c.brief };
  });
  return `
    <h2>まとめ：${inline(t.term)}</h2>
    <ul class="points">${t.questions.map((q) => `<li>${inline(q.point)}</li>`).join("")}</ul>
    <h2>紛らわしい語のまとめ</h2>
    <dl class="gl-confs">
      <div class="gl-conf-self"><dt>${inline(t.term)}</dt><dd>${inline(t.brief)}</dd></div>
      ${confs.map((c) => `<div><dt>${c.name}</dt><dd>${inline(c.brief)}</dd></div>`).join("")}
    </dl>${t.table ? tableHtml(t.table) : ""}`;
}

export { blocks, inline, escapeHtml };
