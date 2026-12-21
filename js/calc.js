// 化学基礎の計算問題ページ（#c-calc 一覧, #c-calc-<分野id> 問題をつくって解くページ）。
// 問題は js/calc-gen.js が毎回新しい数値でつくる。読み込みと画面の切り替えは js/app.js。
// 学習記録は分野ごとに calc:<分野id> で残す（回数と前回の正答）。つくった問題はこのタブを閉じるまで sessionStorage に残す。
import { inline, blocks, escapeHtml } from "./text.js";
import { parseNumber } from "./answer.js";
import { KINDS, findKind, generate, isCorrect, CONSTANTS_NOTE } from "./calc-gen.js";
import * as record from "./record.js";

const COUNTS = [5, 10, 20];
const recKey = (kind) => `calc:${kind.id}`;
const storeKey = (kind) => `kyoutsu-kiso:calc:${kind.id}`;

function loadState(kind) {
  try {
    return JSON.parse(sessionStorage.getItem(storeKey(kind))) || null;
  } catch {
    return null;
  }
}
function saveState(kind, state) {
  try {
    sessionStorage.setItem(storeKey(kind), JSON.stringify(state));
  } catch {
    // 保存できない環境では、ページを離れると問題が消えるだけ
  }
}

// ---------- 一覧 ----------
export function renderCalcList(app, { subject, link }) {
  const units = subject.units.filter((u) => KINDS.some((k) => k.unit === u));
  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の計算問題</h1>
    <p class="lead-note">共通テストでよく出る計算を、数値を変えて何度でも練習できます。分野を選ぶと、出したい問題の種類と問題数を選んで問題をつくれます。答えは数値で入力し、ヒントで途中式を1行ずつ見られます。</p>
    ${units
      .map(
        (u) => `
      <h2>${escapeHtml(u)}</h2>
      <div class="card-grid">
        ${KINDS.filter((k) => k.unit === u)
          .map((k) => {
            const r = record.get(recKey(k));
            return `
          <a class="card calc-card" href="${link(`calc-${k.id}`)}">
            <div class="badges">
              <span class="badge">${k.types.length}種類</span>
              ${r ? `<span class="badge done${record.missedLast(r) ? " miss" : ""}">前回 ${r.lastCorrect}/${r.lastTotal}</span>` : ""}
            </div>
            <h3>${escapeHtml(k.title)}</h3>
            <p>${inline(k.desc)}</p>
            <ul class="calc-type-list">${k.types.map((t) => `<li>${inline(t.name)}</li>`).join("")}</ul>
          </a>`;
          })
          .join("")}
      </div>`,
      )
      .join("")}`;
}

// ---------- 問題をつくって解くページ ----------
export function renderCalcGen(app, id, { subject, link, scrollToTop }) {
  const kind = findKind(id);
  if (!kind) {
    app.innerHTML = `<p class="error">計算問題「${escapeHtml(id)}」が見つかりません。</p><p><a href="${link("calc")}">計算問題の一覧へ</a></p>`;
    return;
  }
  const saved = loadState(kind);
  const state = {
    types:
      saved && Array.isArray(saved.types) ? saved.types.filter((t) => kind.types.some((x) => x.id === t)) : kind.types.map((t) => t.id),
    count: saved && COUNTS.includes(saved.count) ? saved.count : COUNTS[0],
    items: saved && Array.isArray(saved.items) ? saved.items : null,
  };
  if (!state.types.length) state.types = kind.types.map((t) => t.id);

  app.innerHTML = `
    <p class="crumb"><a href="${link("calc")}">← 計算問題の一覧</a></p>
    <h1>${escapeHtml(kind.title)}</h1>
    <p class="lead-note">${inline(kind.desc)}</p>
    <section class="panel calc-setup">
      <h2>出したい問題の種類</h2>
      <div class="calc-types">
        ${kind.types
          .map(
            (t) => `
          <label class="calc-type"><input type="checkbox" value="${escapeHtml(t.id)}"${state.types.includes(t.id) ? " checked" : ""}> <span>${inline(t.name)}</span></label>`,
          )
          .join("")}
      </div>
      <h2>問題数</h2>
      <div class="filters calc-count" role="group" aria-label="問題数">
        ${COUNTS.map((n) => `<button class="chip" type="button" data-count="${n}" aria-pressed="${n === state.count}">${n}問</button>`).join("")}
      </div>
      <p class="input-warn calc-warn" role="alert" hidden>問題の種類を1つ以上選んでください。</p>
      <div class="nav-row"><button class="btn grade-btn" type="button" data-action="make">問題をつくる</button></div>
    </section>
    <div class="calc-area"></div>`;

  const area = app.querySelector(".calc-area");
  const warn = app.querySelector(".calc-warn");
  const checks = [...app.querySelectorAll(".calc-types input")];
  const readTypes = () => checks.filter((x) => x.checked).map((x) => x.value);
  checks.forEach((x) =>
    x.addEventListener("change", () => {
      state.types = readTypes();
      warn.hidden = state.types.length > 0;
    }),
  );
  app.querySelectorAll(".calc-count .chip").forEach((b) =>
    b.addEventListener("click", () => {
      state.count = Number(b.dataset.count);
      app.querySelectorAll(".calc-count .chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }),
  );

  const make = () => {
    state.types = readTypes();
    if (!state.types.length) {
      warn.hidden = false;
      return false;
    }
    warn.hidden = true;
    state.items = generate(kind, state.types, state.count);
    saveState(kind, state);
    showSet();
    return true;
  };
  app.querySelector('[data-action="make"]').addEventListener("click", () => {
    if (make()) scrollToTop(area);
  });

  function showSet() {
    const items = state.items;
    area.innerHTML = `
      <section class="panel questions calc-qs">
        <p class="calc-note"><small>${inline(CONSTANTS_NOTE)}</small></p>
        ${items.map((q, i) => questionHtml(q, i)).join("")}
        <div class="nav-row">
          <button class="btn secondary" type="button" data-action="reset" hidden>やり直す</button>
          <button class="btn grade-btn" type="button" data-action="grade">解答する</button>
        </div>
      </section>
      <section class="panel calc-score" hidden></section>`;

    area.querySelectorAll('[data-action="hint"]').forEach((btn) =>
      btn.addEventListener("click", () => {
        const box = btn.closest(".question");
        const hidden = box.querySelectorAll(".steps li[hidden]");
        if (hidden.length) hidden[0].hidden = false;
        box.querySelector(".steps").hidden = false;
        if (hidden.length <= 1) btn.disabled = true;
        btn.textContent = hidden.length <= 1 ? "途中式はここまで" : "次の行を見る";
      }),
    );
    area.querySelectorAll(".num-input").forEach((x) =>
      x.addEventListener("input", () => {
        const w = x.closest(".question").querySelector(".input-warn");
        if (w) w.remove();
      }),
    );
    area.querySelector('[data-action="grade"]').addEventListener("click", () => {
      if (!checkInputs(area, items)) return;
      let correct = 0;
      const perQ = {};
      items.forEach((q, i) => {
        const ok = gradeOne(area.querySelector(`.question[data-i="${i}"]`), q);
        perQ[`q${i + 1}`] = ok;
        if (ok) correct++;
      });
      record.save(recKey(kind), correct, items.length, perQ);
      area.querySelector('[data-action="grade"]').disabled = true;
      area.querySelector('[data-action="reset"]').hidden = false;
      const score = area.querySelector(".calc-score");
      score.hidden = false;
      score.innerHTML = `
        <h2>結果　${correct} / ${items.length} 問正解</h2>
        <p>${correct === items.length ? "全問正解です。" : "間違えた問は、途中式と解説を見てから「やり直す」で同じ問題を解き直せます。"}数値を変えた問題で練習を続けるときは「新しい問題をつくる」を押してください。</p>
        <div class="nav-row"><button class="btn grade-btn" type="button" data-action="again">新しい問題をつくる</button></div>`;
      score.querySelector('[data-action="again"]').addEventListener("click", () => {
        if (make()) scrollToTop(area);
      });
      scrollToTop(score);
    });
    area.querySelector('[data-action="reset"]').addEventListener("click", () => {
      showSet();
      scrollToTop(area);
    });
  }

  if (state.items && state.items.length) showSet();
}

// 1問分。答えは数値で入れる（sci なら「□ × 10^□」の2つの欄）
function questionHtml(q, i) {
  const unit = q.unit ? `<span class="num-unit">${inline(q.unit)}</span>` : "";
  const field = (cls, label, placeholder) =>
    `<input class="num-input ${cls}" type="text" inputmode="decimal" autocomplete="off" aria-label="${label}" placeholder="${placeholder}">`;
  const inputs = q.sci
    ? `${field("mant", "数値（仮数）", "例 5.0")}<span class="times">× 10</span><sup>${field("exp", "10の指数", "23")}</sup>${unit}`
    : `${field("value", "答えの数値", "数値")}${unit}`;
  return `
    <div class="question number" data-i="${i}">
      <div><span class="q-label">問${i + 1}</span> <span class="badge calc-type-badge">${inline(q.typeName)}</span>${blocks(q.prompt)}
      <p><small>${inline(q.format)}</small></p></div>
      <div class="num-answer">${inputs}</div>
      <div class="hint-row"><button class="btn secondary small" data-action="hint" type="button">ヒント（途中式を1行ずつ見る）</button></div>
      <ol class="steps" hidden>${q.steps.map((s) => `<li hidden>${inline(s)}</li>`).join("")}</ol>
      <div class="result" hidden></div>
    </div>`;
}

// 入力を読む。state は empty・bad・range（仮数が 1 以上 10 未満でない）・ok
function readValue(box, q) {
  if (q.sci) {
    const mt = box.querySelector(".mant").value.trim();
    const et = box.querySelector(".exp").value.trim();
    if (!mt && !et) return { v: NaN, state: "empty" };
    const mant = parseNumber(mt);
    const exp = et === "" ? 0 : parseNumber(et);
    if (!Number.isFinite(mant) || !Number.isInteger(exp)) return { v: NaN, state: "bad" };
    const v = mant * 10 ** exp;
    if (mant !== 0 && (Math.abs(mant) < 1 || Math.abs(mant) >= 10)) return { v, state: "range" };
    return { v, state: "ok" };
  }
  const t = box.querySelector(".value").value.trim();
  if (!t) return { v: NaN, state: "empty" };
  const v = parseNumber(t);
  return { v, state: Number.isFinite(v) ? "ok" : "bad" };
}

function checkInputs(area, items) {
  let first = null;
  items.forEach((q, i) => {
    const box = area.querySelector(`.question[data-i="${i}"]`);
    const old = box.querySelector(".input-warn");
    if (old) old.remove();
    const { state } = readValue(box, q);
    const msg =
      state === "bad"
        ? "数値として読めません。数字を入れてください（単位は書かなくてかまいません）。"
        : state === "range"
          ? "左の欄は 1 以上 10 未満の数にして、10 の何乗かを右の欄に入れてください（例：1.5 × 10<sup>23</sup>）。"
          : "";
    if (!msg) return;
    box.querySelector(".num-answer").insertAdjacentHTML("afterend", `<p class="input-warn" role="alert">${msg}</p>`);
    first = first || box;
  });
  if (first) {
    first.scrollIntoView({ block: "start" });
    return false;
  }
  return true;
}

function gradeOne(box, q) {
  const { v, state } = readValue(box, q);
  const ok = isCorrect(v, q);
  box.querySelectorAll(".num-input").forEach((x) => {
    x.disabled = true;
    x.classList.toggle("correct", ok);
    x.classList.toggle("wrong", !ok);
  });
  box.querySelectorAll(".steps li").forEach((li) => (li.hidden = false));
  const steps = box.querySelector(".steps");
  steps.hidden = false;
  box.querySelector('[data-action="hint"]').hidden = true;
  steps.insertAdjacentHTML("beforebegin", `<h3 class="steps-title">途中式</h3>`);
  const res = box.querySelector(".result");
  res.hidden = false;
  res.innerHTML = `
    <div class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}${state === "empty" ? "（未入力）" : ""}　答え：${inline(q.display)}${q.unit ? ` ${inline(q.unit)}` : ""}</div>
    ${blocks(q.explanation)}`;
  return ok;
}
