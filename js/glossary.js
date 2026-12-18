// 用語集（知識の確認）。語のデータは科目ごとのフォルダ（js/subjects.js の glossary.dir）に、小単元ごとのファイルで置く。
// 一覧（#yg）は単元 → 小単元 → ファイルの順。語のページは #yg-<語のid>。
// 語のページは共通テスト方式の4択の問だけで始まり、全問答え合わせすると、その語のまとめ（各問の point）と
// 紛らわしい語のまとめ（brief）が出る。ここは画面の文字列づくりと検索だけ。読み込み・画面の切り替えは js/app.js。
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

// 1問（4択）。答え合わせの結果は .result に入る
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
      <div class="check-row"><button class="btn small" type="button" data-action="check">この問の解答を見る</button></div>
      <div class="result" hidden></div>
    </div>`;
}

// about（誤りの選択肢が何の説明か）：用語集の語ならその語へのリンク、それ以外は名前のまま
function aboutHtml(about, byId, hrefOf) {
  const other = byId.get(about);
  return other ? `<a href="${hrefOf(other.id)}">${inline(other.term)}</a>` : inline(about);
}

// 答え合わせの結果と、4つの選択肢それぞれの解説
export function glossaryResultHtml(q, picked, byId, hrefOf) {
  const ans = q.choices.findIndex((c) => c.ok);
  const ok = picked === ans;
  const rows = q.choices
    .map((c, k) => {
      const mark = c.ok ? `<span class="gl-ok">正</span>` : `<span class="gl-ng">誤</span>`;
      const about = !c.ok && c.about ? `${aboutHtml(c.about, byId, hrefOf)}の説明。` : "";
      return `<li><span class="num">${circled(k + 1)}</span>${mark}<span>${about}${c.why ? inline(c.why) : c.ok ? "正しい。" : ""}</span></li>`;
    })
    .join("");
  return `<p class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : picked < 0 ? "未解答" : "不正解"}　正解は${circled(ans + 1)}</p>
    <ul class="gl-explain">${rows}</ul>`;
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
    </dl>`;
}

export { blocks, inline, escapeHtml };
