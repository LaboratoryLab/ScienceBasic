// 用語集（知識の確認）。語のデータは科目ごとのフォルダ（js/subjects.js の glossary.dir）に、小単元ごとのファイルで置く。
// 一覧（#yg）は単元 → 小単元 → ファイルの順。語のページは #yg-<語のid>。
// ここは画面の文字列づくりと検索だけ。読み込み・画面の切り替えは js/app.js。
import { blocks, inline, escapeHtml } from "./text.js";
import { GLOSSARY_FIGS } from "./glossary-figs.js";

// 検索用に表記をそろえる：全角英数→半角、大文字→小文字、カタカナ→ひらがな、空白を除く
export function normalize(s) {
  return String(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, "");
}

// 語が検索語に当てはまるか（語・読み・別名・意味のどれかに含まれる）
export function matches(t, q) {
  if (!q) return true;
  return [t.term, t.yomi, ...(t.aliases || []), t.meaning].some((s) => normalize(s).includes(q));
}

// 一覧の1行
export function termRow(t, href) {
  return `<li data-term="${escapeHtml(t.id)}">
      <a class="gl-row" href="${href}">
        <span class="gl-head"><span class="gl-term">${inline(t.term)}</span><span class="gl-yomi">${escapeHtml(t.yomi)}</span></span>
        <span class="gl-meaning">${inline(t.meaning)}</span>
      </a>
    </li>`;
}

export function figureHtml(id) {
  const f = GLOSSARY_FIGS[id];
  if (!f) return "";
  return `<figure class="gl-fig">${f.svg()}<figcaption>${inline(f.title)}</figcaption></figure>`;
}

// まぎれやすい語。id があれば用語集のその語へのリンク、なければ name をそのまま出す
export function confusableHtml(c, byId, hrefOf) {
  const other = c.id ? byId.get(c.id) : null;
  const name = other ? `<a href="${hrefOf(other.id)}">${inline(other.term)}</a>` : inline(c.name || "");
  return `<div class="gl-conf"><h3>${name}</h3>${blocks(c.diff)}</div>`;
}

export { blocks, inline, escapeHtml };
