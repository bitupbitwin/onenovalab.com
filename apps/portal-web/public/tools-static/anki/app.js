// OneNova Lab 2026-12-12, AGPL-3.0-or-later. See /open-source/anki/NOTICE.txt.
import { backup, restore, choices, interval, dueCards, note, createCard, mergeTsv, toTsv, LIMIT } from "./model.js";
const $ = (id) => document.getElementById(id);
const key = "onenova-anki:v1";
let cards = [],
  stored = null,
  locked = false;
let editing = null,
  previous = null,
  current = null,
  visible = 20;
function message(text = "", error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}
function report(error) {
  message(error.message || "操作未完成，请重试。", true);
}
function lock() {
  locked = true;
  message("本机存储不可读或已被其他页面更改，已停止写入。请先下载备份再刷新。", true);
}
try {
  stored = localStorage.getItem(key);
  if (stored !== null) cards = restore(stored);
} catch {
  lock();
}
window.addEventListener("storage", (e) => {
  if (e.key === key || e.key === null) lock();
});
function commit(next) {
  if (locked) {
    lock();
    return false;
  }
  if (next.length > LIMIT) {
    message("每个浏览器最多保存 1000 张卡片。", true);
    return false;
  }
  const data = backup(next);
  try {
    if (localStorage.getItem(key) !== stored) {
      lock();
      return false;
    }
    localStorage.setItem(key, data);
  } catch {
    message("保存失败，原卡片已保留。请检查浏览器存储权限或剩余空间。", true);
    return false;
  }
  stored = data;
  cards = next;
  previous = null;
  current = null;
  message();
  return true;
}
function button(label, handler) {
  const el = document.createElement("button");
  el.textContent = label;
  el.onclick = handler;
  return el;
}
function when(time) {
  return new Date(time).toLocaleString("zh-CN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}
function review() {
  const now = Date.now();
  const due = dueCards(cards, now);
  current = due[0] ?? null;
  $("stats").textContent = "待学 " + due.length + " 张 · 共 " + cards.length + " 张";
  $("undo").hidden = !previous;
  $("answer").hidden = true;
  $("answer").textContent = "";
  $("grades").hidden = true;
  $("grades").replaceChildren();
  $("show").hidden = !current;
  $("starter").hidden = cards.length > 0;
  if (current) {
    $("kind").textContent =
      { new: "新卡", step1: "学习中", step2: "学习中", review: "复习", relearn: "重新学习" }[current.stage] + " · 正面";
    $("question").textContent = current.front;
    $("tip").textContent = "先回想答案，再翻面查看。";
  } else if (cards.length) {
    $("kind").textContent = "本轮完成";
    $("question").textContent = "这次的卡片都复习完了";
    $("tip").textContent = "下次复习时间为 " + when(Math.min(...cards.map((c) => c.due))) + "，到时本页会自动更新。";
  } else {
    $("kind").textContent = "开始学习";
    $("question").textContent = "想记住什么？";
    $("tip").textContent = "用自己的问题和答案制卡，或从表格中一次导入多张。";
  }
}
setInterval(() => {
  if (!$("review").hidden && !current && cards.some((c) => c.due <= Date.now())) review();
}, 1000);
$("show").onclick = () => {
  const card = current;
  if (!card) return;
  $("answer").textContent = card.back;
  $("answer").hidden = false;
  $("kind").textContent = "对照答案";
  $("show").hidden = true;
  $("tip").textContent = "按回忆难度评分。按钮下方是预计下次复习的间隔。";
  const now = Date.now();
  const labels = ["重来", "困难", "良好", "简单"];
  const buttons = choices(card, now).map((choice, i) => {
    const el = button(labels[i], () => {
      if (current !== card) return;
      const before = cards;
      const next = { ...choice, due: Date.now() + (choice.due - now) };
      if (commit(cards.map((c) => (c === card ? next : c)))) {
        previous = before;
        review();
        if (current) $("show").focus({ preventScroll: true });
      }
    });
    const time = document.createElement("small");
    time.textContent = interval(choice.due - now);
    el.append(time);
    return el;
  });
  $("grades").replaceChildren(...buttons);
  $("grades").hidden = false;
  buttons[0].focus({ preventScroll: true });
};
$("undo").onclick = () => {
  if (previous && commit(previous)) review();
};
function list() {
  $("total").textContent = "我的卡片 · " + cards.length;
  const term = $("search").value.trim().toLowerCase();
  const matches = cards.filter((c) => [c.front, c.back].some((text) => text.toLowerCase().includes(term)));
  $("more").hidden = visible >= matches.length;
  $("cards").replaceChildren();
  if (!matches.length) $("cards").textContent = cards.length ? "没有匹配的卡片。" : "还没有卡片。";
  for (const card of matches.slice(0, visible)) {
    const row = document.createElement("div");
    row.className = "card row spread";
    const fields = document.createElement("div");
    const q = document.createElement("strong");
    q.textContent = card.front;
    const a = document.createElement("p");
    a.textContent = card.back;
    const due = document.createElement("small");
    due.textContent = !card.due ? "新卡" : card.due <= Date.now() ? "待复习" : "下次 · " + when(card.due);
    fields.append(q, a, due);
    const edit = button("编辑", () => editor(card));
    const remove = button("删除", () => {
      if (confirm("确定删除这张卡片和复习进度？") && commit(cards.filter((c) => c !== card))) {
        closeEditor();
        list();
      }
    });
    remove.className = "error";
    row.append(fields, edit, remove);
    $("cards").append(row);
  }
}
function page(name) {
  for (const tab of document.querySelectorAll("nav button")) {
    const active = tab.dataset.page === name;
    tab.setAttribute("aria-pressed", String(active));
    $(tab.dataset.page).hidden = !active;
  }
  const status = $("status");
  $(name).prepend(status);
  if (!locked) message();
  else lock();
  if (name === "review") review();
  if (name === "manage") list();
  if (name === "transfer") {
    $("export").disabled = !cards.length;
    $("backup").disabled = !cards.length && !stored;
  }
}
for (const tab of document.querySelectorAll("nav button")) tab.onclick = () => page(tab.dataset.page);
function closeEditor() {
  editing = null;
  $("editor").hidden = true;
  $("front").value = "";
  $("back").value = "";
}
function editor(card = null) {
  page("manage");
  // A review can replace the card object while an edit draft is open.
  editing = card?.front ?? null;
  $("heading").textContent = card ? "编辑卡片" : "新建卡片";
  $("front").value = card?.front ?? "";
  $("back").value = card?.back ?? "";
  $("editor").hidden = false;
  $("front").focus();
}
$("add").onclick = $("start").onclick = () => editor();
$("cancel").onclick = closeEditor;
$("save").onclick = () => {
  try {
    const { front, back } = note($("front").value, $("back").value);
    if (cards.some((c) => c.front !== editing && c.front === front))
      throw Error("已有相同正面的卡片，请直接编辑原卡。");
    const next = editing
      ? cards.map((c) => (c.front === editing ? { ...c, front, back } : c))
      : [createCard(front, back), ...cards];
    if (commit(next)) {
      closeEditor();
      $("search").value = "";
      list();
      message("已保存，可继续新建或去复习。");
    }
  } catch (e) {
    report(e);
  }
};
$("go").onclick = () => page("review");
$("sample").onclick = () => {
  if (
    !cards.length &&
    commit([
      createCard("地球上面积最大的海洋是？", "太平洋"),
      createCard("“光年”衡量的是时间还是距离？", "距离。光在真空中一年走过的路程。"),
      createCard("to get the hang of something 是什么意思？", "掌握做某件事的窍门。"),
    ])
  )
    review();
};
$("search").oninput = () => {
  visible = 20;
  list();
};
$("more").onclick = () => {
  visible += 20;
  list();
};
function download(data, name, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
$("backup").onclick = () => download(stored ?? backup(cards), "anki-backup.json", "application/json");
$("export").onclick = () => download(toTsv(cards), "anki-cards.txt", "text/plain;charset=utf-8");
$("import").onclick = () => {
  try {
    const next = mergeTsv(cards, $("paste").value);
    const count = next.length - cards.length;
    if (!count) throw Error("未找到新卡片。请检查输入，正面相同的卡片会跳过。");
    if (commit(next)) {
      closeEditor();
      $("paste").value = "";
      page("review");
      message("已添加 " + count + " 张卡片。");
    }
  } catch (e) {
    report(e);
  }
};
async function readFile(input, isBackup) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 8000000) throw Error("文件不能超过 8 MB。");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (!isBackup) {
      $("paste").value = text;
      message("已读取文件，请核对内容后追加卡片。");
      return;
    }
    const next = restore(text);
    if (!next.length) throw Error();
    if (
      confirm("用备份中的 " + next.length + " 张卡片和进度替换本机的 " + cards.length + " 张卡片？") &&
      commit(next)
    ) {
      closeEditor();
      page("review");
      message("已恢复备份。");
    }
  } catch {
    message("文件无效或超过 8 MB，请检查格式和 UTF-8 编码。本机卡片未更改。", true);
  }
}
$("textfile").onchange = () => readFile($("textfile"), false);
$("restore").onchange = () => readFile($("restore"), true);
page("review");
