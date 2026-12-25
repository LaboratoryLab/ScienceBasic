// 化学基礎の計算問題ページ（#c-calc 一覧, #c-calc-<分野id> 問題をつくって解くページ）。
// 問題は js/calc-gen.js が毎回新しい数値でつくる。読み込みと画面の切り替えは js/app.js。
// 1問ずつ答え合わせする（用語集と同じ）。学習記録は全問答えたときに、分野ごとに calc:<分野id> で残す（回数と前回の正答）。つくった問題はこのタブを閉じるまで sessionStorage に残す。
import { inline, blocks, escapeHtml, circled } from "./text.js";
import { generateJissen } from "./calc-jissen.js";
import { mountFigure, mountGraphs } from "./graph.js";
import { parseNumber } from "./answer.js";
import { KINDS, findKind, generate, isCorrect, CONSTANTS_NOTE, LEVEL_NAMES, levelCounts } from "./calc-gen.js";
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
    <p class="lead-note">共通テストでよく出る計算を、数値を変えて何度でも練習できます。分野を選ぶと、出したい問題の種類と問題数を選んで問題をつくれます。基礎 → 中難易度 → 高難易度 の順に出ます。答えは数値で入力して1問ずつ「解答する」で答え合わせし、ヒントで途中式を1行ずつ見られます。</p>
    <section class="panel calc-jissen-entry">
      <h2>実践的な計算問題</h2>
      <p>共通テスト・模試の形の大問です。実験の場面の文章や表・グラフを読み取り、いくつかの計算をつないで答えます。数値は毎回変わります。</p>
      <div class="nav-row"><a class="btn grade-btn" href="${link("calc-jissen")}">実践的な計算問題に挑戦</a></div>
    </section>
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
export function renderCalcGen(app, id, { subject, link, scrollToTop, addCleanup = () => {} }) {
  if (id === "jissen") return renderCalcJissen(app, { link, scrollToTop, addCleanup });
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
      <p class="lead-note calc-level-note"></p>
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
  // 問題数ごとの難易度の内訳（基礎 → 中 → 高 の順に出る）
  const levelNote = app.querySelector(".calc-level-note");
  const showLevels = () => {
    const [b, m, h] = levelCounts(state.count);
    levelNote.textContent = `基礎 ${b}問 → 中難易度 ${m}問 → 高難易度 ${h}問 の順に出ます。中・高難易度は、選んだ種類に近い問題から出します。`;
  };
  showLevels();
  app.querySelectorAll(".calc-count .chip").forEach((b) =>
    b.addEventListener("click", () => {
      state.count = Number(b.dataset.count);
      showLevels();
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

  // 用語集と同じく1問ずつ答え合わせする。各問の「解答する」（入力欄で Enter でもよい）で、その問の正誤・途中式・解説が出る。
  // 1問でも答えると下に「やり直す」が出て、全問答えると結果と「新しい問題をつくる」が出る（記録はそのとき残す）
  function showSet() {
    const items = state.items;
    const results = {};
    area.innerHTML = `
      <section class="panel questions calc-qs">
        <p class="calc-note"><small>${inline(CONSTANTS_NOTE)}</small></p>
        ${items.map((q, i) => questionHtml(q, i)).join("")}
        <div class="nav-row">
          <button class="btn secondary" type="button" data-action="reset" hidden>やり直す</button>
          <span></span>
        </div>
      </section>
      <section class="panel calc-score" hidden></section>`;

    wireQuestions(area.querySelector(".calc-qs"), Object.fromEntries(items.map((q, i) => [String(i), q])), (key, ok) => {
      results[`q${Number(key) + 1}`] = ok;
      area.querySelector('[data-action="reset"]').hidden = false;
      if (Object.keys(results).length === items.length) finish();
    });

    const finish = () => {
      const correct = Object.values(results).filter(Boolean).length;
      record.save(recKey(kind), correct, items.length, results);
      const score = area.querySelector(".calc-score");
      score.hidden = false;
      score.innerHTML = `
        <h2>結果　${correct} / ${items.length} 問正解</h2>
        <p>${correct === items.length ? "全問正解です。" : "間違えた問は、途中式と解説を見てから「やり直す」で同じ問題を解き直せます。"}数値を変えた問題で練習を続けるときは「新しい問題をつくる」を押してください。</p>
        <div class="nav-row"><button class="btn grade-btn" type="button" data-action="again">新しい問題をつくる</button></div>`;
      score.querySelector('[data-action="again"]').addEventListener("click", () => {
        if (make()) scrollToTop(area);
      });
    };
    area.querySelector('[data-action="reset"]').addEventListener("click", () => {
      showSet();
      scrollToTop(area);
    });
  }

  if (state.items && state.items.length) showSet();
}

// 1問分。答えは数値で入れる（sci なら「□ × 10^□」の2つの欄）
// opts.label は問の番号の表示、opts.badges は難易度・種類のバッジを出すか（実践問題では出さない）
function questionHtml(q, i, { label = `問${i + 1}`, badges = true } = {}) {
  if (q.choices || q.graphChoices) return choiceHtml(q, i, label);
  const unit = q.unit ? `<span class="num-unit">${inline(q.unit)}</span>` : "";
  const field = (cls, label, placeholder) =>
    `<input class="num-input ${cls}" type="text" inputmode="decimal" autocomplete="off" aria-label="${label}" placeholder="${placeholder}">`;
  const inputs = q.sci
    ? `${field("mant", "数値（仮数）", "例 5.0")}<span class="times">× 10</span><sup>${field("exp", "10の指数", "23")}</sup>${unit}`
    : `${field("value", "答えの数値", "数値")}${unit}`;
  return `
    <div class="question number" data-i="${i}">
      <div><span class="q-label">${label}</span>${badges ? ` <span class="badge level-badge lv${q.level || 1}">${LEVEL_NAMES[q.level || 1]}</span> <span class="badge calc-type-badge">${inline(q.typeName)}</span>` : ""}${blocks(q.prompt)}
      <p><small>${inline(q.format)}</small></p></div>
      <div class="num-answer">${inputs}</div>
      <div class="hint-row"><button class="btn secondary small" data-action="hint" type="button">ヒント（途中式を1行ずつ見る）</button></div>
      <ol class="steps" hidden>${q.steps.map((s) => `<li hidden>${inline(s)}</li>`).join("")}</ol>
      <div class="nav-row check-row"><button class="btn grade-btn" type="button" data-action="check">解答する</button></div>
      <div class="result" hidden></div>
    </div>`;
}

// 選んで答える問（実践問題のマーク式）。選んだ時点で答え合わせする（用語集と同じ）
function choiceHtml(q, i, label) {
  if (q.graphChoices)
    return `
    <div class="question choice-q" data-i="${i}">
      <div><span class="q-label">${label}</span>${blocks(q.prompt)}</div>
      <ul class="choices graph-choices">
        ${q.graphChoices
          .map(
            (g, k) => `
          <li><label>
            <span class="gc-top"><input type="radio" name="cq-${i}" value="${k + 1}"><span class="num">${circled(k + 1)}</span></span>
            <span class="cg" data-k="${k}"></span>
          </label></li>`,
          )
          .join("")}
      </ul>
      <ol class="steps" hidden>${q.steps.map((s) => `<li>${inline(s)}</li>`).join("")}</ol>
      <div class="result" hidden></div>
    </div>`;
  return `
    <div class="question choice-q" data-i="${i}">
      <div><span class="q-label">${label}</span>${blocks(q.prompt)}</div>
      <ul class="choices">
        ${q.choices
          .map(
            (c, k) => `
          <li><label>
            <input type="radio" name="cq-${i}" value="${k + 1}">
            <span class="num">${circled(k + 1)}</span>
            <span>${inline(c)}</span>
          </label></li>`,
          )
          .join("")}
      </ul>
      <ol class="steps" hidden>${q.steps.map((s) => `<li>${inline(s)}</li>`).join("")}</ol>
      <div class="result" hidden></div>
    </div>`;
}

function gradeChoice(box, q, picked) {
  const ok = picked === q.correct;
  box.querySelectorAll("input").forEach((x) => (x.disabled = true));
  box.querySelectorAll(".choices label").forEach((lb, k) => {
    if (k + 1 === q.correct) lb.classList.add("correct");
    else if (k + 1 === picked) lb.classList.add("wrong");
  });
  const steps = box.querySelector(".steps");
  steps.hidden = false;
  steps.insertAdjacentHTML("beforebegin", `<h3 class="steps-title">途中式</h3>`);
  const res = box.querySelector(".result");
  res.hidden = false;
  res.innerHTML = `
    <div class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}　正答：${circled(q.correct)}${q.choices ? ` ${inline(q.choices[q.correct - 1])}` : ""}</div>
    ${blocks(q.explanation)}`;
  return ok;
}

// 問を1問ずつ答え合わせできるようにする。数値の問は「解答する」か Enter、選ぶ問は選んだ時点。onAnswer(番号, 正誤) を呼ぶ
function wireQuestions(root, items, onAnswer) {
  root.querySelectorAll('[data-action="hint"]').forEach((btn) =>
    btn.addEventListener("click", () => {
      const box = btn.closest(".question");
      const hidden = box.querySelectorAll(".steps li[hidden]");
      if (hidden.length) hidden[0].hidden = false;
      box.querySelector(".steps").hidden = false;
      if (hidden.length <= 1) btn.disabled = true;
      btn.textContent = hidden.length <= 1 ? "途中式はここまで" : "次の行を見る";
    }),
  );
  root.querySelectorAll(".num-input").forEach((x) =>
    x.addEventListener("input", () => {
      const w = x.closest(".question").querySelector(".input-warn");
      if (w) w.remove();
    }),
  );
  root.querySelectorAll(".question").forEach((box) => {
    const key = box.dataset.i;
    const q = items[key];
    if (q.choices || q.graphChoices) {
      box.querySelector(".choices").addEventListener("change", (e) => {
        if (!e.target.matches('input[type="radio"]') || box.dataset.answered) return;
        box.dataset.answered = "1";
        onAnswer(key, gradeChoice(box, q, Number(e.target.value)));
      });
      return;
    }
    const answerOne = () => {
      if (box.dataset.answered || !checkInput(box, q)) return;
      box.dataset.answered = "1";
      const ok = gradeOne(box, q);
      box.querySelector(".check-row").remove();
      onAnswer(key, ok);
    };
    box.querySelector('[data-action="check"]').addEventListener("click", answerOne);
    box.querySelectorAll(".num-input").forEach((x) =>
      x.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          answerOne();
        }
      }),
    );
  });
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

// 答え合わせの前に、入力が読めるかを調べる。読めなければ注意を出して採点しない（1問ずつ答えるので、空のときも注意する）
function checkInput(box, q) {
  const old = box.querySelector(".input-warn");
  if (old) old.remove();
  const { state } = readValue(box, q);
  const msg =
    state === "empty"
      ? "答えの数値を入れてから「解答する」を押してください。わからないときは、ヒントで途中式を見られます。"
      : state === "bad"
        ? "数値として読めません。数字を入れてください（単位は書かなくてかまいません）。"
        : state === "range"
          ? "左の欄は 1 以上 10 未満の数にして、10 の何乗かを右の欄に入れてください（例：1.5 × 10<sup>23</sup>）。"
          : "";
  if (!msg) return true;
  box.querySelector(".num-answer").insertAdjacentHTML("afterend", `<p class="input-warn" role="alert">${msg}</p>`);
  return false;
}

function gradeOne(box, q) {
  const { v } = readValue(box, q);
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
    <div class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}　答え：${inline(q.display)}${q.unit ? ` ${inline(q.unit)}` : ""}</div>
    ${blocks(q.explanation)}`;
  return ok;
}

// ---------- 実践的な計算問題（共通テスト・模試の形の大問） ----------
// テーマを選び、大問の数（1〜3）を選んでつくる。大問ごとにリード文（表・グラフ）と小問が並び、小問は1問ずつ答え合わせする。
// 学習記録は calc:jissen で残す。つくった大問はこのタブを閉じるまで sessionStorage に残す
const JISSEN_KEY = "kyoutsu-kiso:calc:jissen";
const RECENT_KEY = "kyoutsu-kiso:calc:jissen-recent"; // 最近出した実験（古い順）。端末に残し、次に出すときに避ける
const RECENT_MAX = 10;
const SET_COUNTS = [1, 2, 3];
function renderCalcJissen(app, { link, scrollToTop, addCleanup }) {
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(JISSEN_KEY));
  } catch {
    saved = null;
  }
  const state = {
    count: saved && SET_COUNTS.includes(saved.count) ? saved.count : 1,
    sets: saved && Array.isArray(saved.sets) && saved.sets.every((x) => x.exp) ? saved.sets : null,
  };
  const save = () => {
    try {
      sessionStorage.setItem(JISSEN_KEY, JSON.stringify(state));
    } catch {
      // 保存できない環境では、ページを離れると問題が消えるだけ
    }
  };
  const loadRecent = () => {
    try {
      const r = JSON.parse(localStorage.getItem(RECENT_KEY));
      return Array.isArray(r) ? r : [];
    } catch {
      return [];
    }
  };
  const pushRecent = (ids) => {
    const r = loadRecent().filter((x) => !ids.includes(x));
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify([...r, ...ids].slice(-RECENT_MAX)));
    } catch {
      // 保存できない環境では、続けて同じ実験が出ることがあるだけ
    }
  };
  let teardown = [];
  const clearGraphs = () => {
    teardown.forEach((f) => {
      try {
        f && f();
      } catch {
        // 片付けに失敗しても画面は作り直す
      }
    });
    teardown = [];
  };
  addCleanup(clearGraphs);

  app.innerHTML = `
    <p class="crumb"><a href="${link("calc")}">← 計算問題の一覧</a></p>
    <h1>実践的な計算問題</h1>
    <p class="lead-note">共通テスト・模試の形の大問です。30種類をこえる実験から、場面・数値・問を変えて毎回出します（最近解いた実験はしばらく出ません）。実験の文章や表・グラフを読み、いくつかの計算をつないで答えます。数値で答える問は「解答する」、選ぶ問は選んだ時点で答え合わせします。</p>
    <section class="panel calc-setup">
      <h2>大問の数</h2>
      <div class="filters calc-count" role="group" aria-label="大問の数">
        ${SET_COUNTS.map((n) => `<button class="chip" type="button" data-count="${n}" aria-pressed="${n === state.count}">${n}題</button>`).join("")}
      </div>
      <div class="nav-row"><button class="btn grade-btn" type="button" data-action="make">問題をつくる</button></div>
    </section>
    <div class="calc-area"></div>`;

  const area = app.querySelector(".calc-area");
  app.querySelectorAll(".calc-count .chip").forEach((b) =>
    b.addEventListener("click", () => {
      state.count = Number(b.dataset.count);
      app.querySelectorAll(".calc-count .chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }),
  );
  const make = () => {
    state.sets = generateJissen(state.count, loadRecent());
    pushRecent(state.sets.map((x) => x.exp));
    save();
    show();
    return true;
  };
  app.querySelector('[data-action="make"]').addEventListener("click", () => {
    if (make()) scrollToTop(area);
  });

  function show() {
    clearGraphs();
    const sets = state.sets;
    const items = {};
    const results = {};
    let total = 0;
    area.innerHTML = `
      ${sets
        .map((set, si) => {
          const head = sets.length > 1 ? `第${si + 1}題　` : "";
          return `
        <section class="panel lead jissen-lead" data-set="${si}">
          <h2>${escapeHtml(head)}${inline(set.title)}</h2>
          ${blocks(set.lead)}
          ${set.graphs && set.graphs.length ? `<div class="jissen-figs"></div>` : ""}
        </section>
        <section class="panel questions calc-qs">
          ${set.questions
            .map((q, qi) => {
              const key = `${si}-${qi}`;
              items[key] = q;
              total++;
              return questionHtml(q, key, { label: `問${qi + 1}`, badges: false });
            })
            .join("")}
        </section>`;
        })
        .join("")}
      <div class="nav-row">
        <button class="btn secondary" type="button" data-action="reset" hidden>やり直す</button>
        <span></span>
      </div>
      <section class="panel calc-score" hidden></section>`;
    sets.forEach((set, si) => {
      const el = area.querySelector(`.jissen-lead[data-set="${si}"] .jissen-figs`);
      if (el) {
        const specs = Object.fromEntries(set.graphs.map((g) => [g.id, g]));
        teardown.push(
          mountFigure(
            el,
            specs,
            set.graphs.map((g) => g.id),
          ),
        );
      }
    });
    // グラフを選ぶ問の選択肢（小さいグラフ）
    area.querySelectorAll(".graph-choices .cg").forEach((el) => {
      const q = items[el.closest(".question").dataset.i];
      teardown.push(mountGraphs(el, {}, [q.graphChoices[Number(el.dataset.k)]], [], { mini: true }));
    });
    const finish = () => {
      const correct = Object.values(results).filter(Boolean).length;
      record.save("calc:jissen", correct, total, results);
      const score = area.querySelector(".calc-score");
      score.hidden = false;
      score.innerHTML = `
        <h2>結果　${correct} / ${total} 問正解</h2>
        <p>${correct === total ? "全問正解です。" : "間違えた問は、途中式と解説を見てから「やり直す」で同じ問題を解き直せます。"}別の実験・別の数値の大問に挑戦するときは「新しい問題をつくる」を押してください。</p>
        <div class="nav-row"><button class="btn grade-btn" type="button" data-action="again">新しい問題をつくる</button></div>`;
      score.querySelector('[data-action="again"]').addEventListener("click", () => {
        if (make()) scrollToTop(area);
      });
    };
    area.querySelectorAll(".calc-qs").forEach((qs) =>
      wireQuestions(qs, items, (key, ok) => {
        results[key] = ok;
        area.querySelector('[data-action="reset"]').hidden = false;
        if (Object.keys(results).length === total) finish();
      }),
    );
    area.querySelector('[data-action="reset"]').addEventListener("click", () => {
      show();
      scrollToTop(area);
    });
  }

  if (state.sets && state.sets.length) show();
}
