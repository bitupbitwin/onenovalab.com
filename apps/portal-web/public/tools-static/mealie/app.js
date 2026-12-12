// OneNova Lab, 2026-12-12. AGPL-3.0. See /open-source/mealie/NOTICE.txt.
import {
  monday,
  today,
  addDays,
  weekOf,
  weekdays,
  meals,
  initial,
  validate,
  shopping,
  units,
  pruneChecks,
  fillEmpty,
  quantity,
} from "./model.js";
const $ = (id) => document.getElementById(id);
const key = "onenova-mealie:v1";
const levels = Array.from({ length: 20 }, (_, i) => i + 1);
let start = monday(today()),
  data = initial(),
  snapshot = null,
  locked = false;
let slot = null,
  editing = null,
  selectedId = null,
  fromDetail = false;
const week = () => weekOf(data, start);
const recipe = (id) => data.recipes.find((r) => r.id === id);
function node(tag, cls = "", text = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}
function button(text, fn, cls = "", label = "") {
  const b = node("button", cls, text);
  b.onclick = fn;
  if (label) b.setAttribute("aria-label", label);
  return b;
}
function options(el, choices, value, suffix = "") {
  el.replaceChildren(...choices.map((v) => new Option(v + suffix, v)));
  el.value = String(value);
  return el;
}
function portions(n) {
  const select = options(node("select"), levels, n, " 人份");
  select.setAttribute("aria-label", "用餐人数");
  return select;
}
function notify(text = "", error = false) {
  $("notice").textContent = text;
  $("notice").className = error ? "error" : "";
  if (error) $("notice").scrollIntoView({ block: "nearest" });
}
function lock() {
  locked = true;
  $("saved").className = "error";
  $("saved").textContent = "暂停写入 · 请备份后刷新";
  notify("本机存储不可读或其他页面更改了记录，已停止写入以保护原数据。请在备份页下载原始记录。", true);
}
try {
  snapshot = localStorage.getItem(key);
  if (snapshot !== null) data = validate(JSON.parse(snapshot));
} catch {
  lock();
}
window.addEventListener("storage", (e) => {
  if (e.key === key || e.key === null) lock();
});
function commit(change) {
  if (locked) {
    lock();
    return false;
  }
  const next = structuredClone(data);
  try {
    change(next);
    validate(next);
    pruneChecks(next);
    const json = JSON.stringify(next);
    if (new Blob([json]).size > 4000000) throw Error("记录超出 4 MB，请先备份并清理旧菜单。");
    try {
      if (localStorage.getItem(key) !== snapshot) {
        lock();
        return false;
      }
      localStorage.setItem(key, json);
    } catch {
      throw Error("无法保存，请检查浏览器存储空间和权限。原数据未更改。");
    }
    snapshot = json;
    data = next;
    $("saved").textContent = "已保存在此浏览器";
    notify();
    return true;
  } catch (error) {
    notify(error.message, true);
    return false;
  }
}
function updateWeek(change) {
  return commit((doc) => {
    const w = weekOf(doc, start);
    if (!doc.weeks.includes(w)) doc.weeks.push(w);
    change(w, doc);
    if (!w.extras.length && !w.meals.length && w.people === 2) doc.weeks = doc.weeks.filter((item) => item !== w);
  });
}
function period() {
  const end = addDays(start, 6);
  const display = (d) => d.replaceAll("-", ".");
  $("dates").textContent = display(start) + " – " + display(start.slice(0, 4) === end.slice(0, 4) ? end.slice(5) : end);
  $("people").value = String(week().people);
  $("today").disabled = start === monday(today());
}
function switchWeek(day) {
  start = day;
  page($("plan").hidden ? "shop" : "plan", false);
}
$("prev").onclick = () => switchWeek(addDays(start, -7));
$("next").onclick = () => switchWeek(addDays(start, 7));
$("today").onclick = () => switchWeek(monday(today()));
options($("people"), levels, 2, " 人");
$("people").onchange = () => {
  const n = Number($("people").value),
    w = week();
  if (
    w.meals.some((m) => m.people !== w.people) &&
    !confirm("本周有单独调整份数的菜，要把所有菜都改为 " + n + " 人份吗？")
  ) {
    period();
    return;
  }
  if (
    updateWeek((w) => {
      w.people = n;
      for (const m of w.meals) m.people = n;
    })
  )
    switchWeek(start);
  else period();
};
function page(name, scroll = true) {
  if (!locked) notify();
  for (const id of ["plan", "book", "shop", "backup", "detail", "editor"]) $(id).hidden = id !== name;
  $("period").hidden = !["plan", "shop"].includes(name);
  for (const tab of document.querySelectorAll("nav button"))
    tab.setAttribute("aria-pressed", String(tab.dataset.page === name));
  if (!$("period").hidden) period();
  if (name === "plan") plan();
  if (name === "book") book();
  if (name === "shop") shop();
  if (name === "backup") $("summary").textContent = data.recipes.length + " 道食谱 · " + data.weeks.length + " 周记录";
  if (scroll) document.querySelector("header").scrollIntoView({ block: "nearest" });
}
for (const tab of document.querySelectorAll("nav button"))
  tab.onclick = () => {
    if (!$("editor").hidden && !confirm("离开后本次未保存的食谱修改会丢失，确认离开？")) return;
    slot = null;
    page(tab.dataset.page);
  };
function slotName(index) {
  return weekdays[Math.floor(index / 3)] + " " + meals[index % 3];
}
function plan() {
  const w = week();
  const n = new Set(w.meals.map((m) => m.slot)).size;
  $("progress").textContent = "已安排 " + n + " / 21 餐";
  $("fill").disabled = n === 21;
  $("clear").disabled = n === 0;
  const labels = node("div", "day labels");
  labels.append(node("span", "", "日期"), ...meals.map((m) => node("span", "", m)));
  $("grid").replaceChildren(labels);
  weekdays.forEach((day, i) => {
    const date = addDays(start, i),
      current = date === today();
    const row = node("div", current ? "day current" : "day");
    const head = node("strong", "", current ? "今天" : day);
    head.append(node("small", "", date.slice(5).replace("-", "/")));
    row.append(head);
    meals.forEach((name, j) => {
      const index = i * 3 + j,
        dishes = w.meals.filter((m) => m.slot === index);
      const cell = button(
        "",
        () => pick(index),
        dishes.length ? "slot" : "slot empty",
        slotName(index) + " " + (dishes.map((m) => recipe(m.id).name).join("、") || "选菜"),
      );
      cell.append(node("span", "mobile", name));
      if (!dishes.length) cell.append(node("span", "", "＋ 选菜"));
      for (const m of dishes) {
        const line = node("b", "", recipe(m.id).name);
        line.append(node("small", "", m.people + " 人份"));
        cell.append(line);
      }
      row.append(cell);
    });
    $("grid").append(row);
  });
}
$("fill").onclick = () => {
  if (!data.recipes.length) {
    notify("请先在我的食谱中新建菜谱。", true);
    return;
  }
  if (updateWeek((w, doc) => fillEmpty(doc, w))) {
    plan();
    if (!$("fill").disabled) notify("部分餐次缺少对应时段的食谱，可手动选菜。");
  }
};
$("clear").onclick = () => {
  if (confirm("清空所选周的排餐和对应购物用量？食谱、其他周和额外采购会保留。") && updateWeek((w) => (w.meals = [])))
    plan();
};
$("buy").onclick = () => page("shop");
function pick(index) {
  slot = index;
  $("query").value = "";
  $("filter").value = "all";
  page("book");
}
function book() {
  const picking = slot !== null;
  $("selected").hidden = !picking;
  $("bookTitle").textContent = picking ? slotName(slot) + " · " + addDays(start, Math.floor(slot / 3)) : "我的食谱";
  if (picking) {
    const selected = $("selected");
    const mealsHere = week().meals.filter((m) => m.slot === slot);
    const top = node("div", "row spread");
    top.append(
      node("strong", "", "已选 " + mealsHere.length + " / 6 道"),
      button("返回菜单", () => page("plan"), "primary"),
    );
    selected.replaceChildren(top);
    for (const dish of mealsHere) {
      const r = recipe(dish.id),
        row = node("div", "row");
      const select = portions(dish.people);
      select.setAttribute("aria-label", r.name + "份数");
      const match = (m) => m.slot === slot && m.id === dish.id;
      select.onchange = () => {
        if (updateWeek((w) => (w.meals.find(match).people = Number(select.value)))) book();
        else select.value = dish.people;
      };
      row.append(
        node("strong", "grow", r.name),
        select,
        button("移除", () => {
          if (updateWeek((w) => (w.meals = w.meals.filter((m) => !match(m))))) book();
        }),
      );
      selected.append(row);
    }
  }
  library();
}
function library() {
  const q = $("query").value.trim().toLowerCase(),
    filter = $("filter").value;
  const list = data.recipes.filter(
    (r) =>
      (filter === "all" || (filter === "star" ? r.favorite : r.breakfast === (filter === "am"))) &&
      [r.name, ...r.items.map((i) => i.name)].some((t) => t.toLowerCase().includes(q)),
  );
  if (slot !== null)
    list.sort((a, b) => Number(b.breakfast === (slot % 3 === 0)) - Number(a.breakfast === (slot % 3 === 0)));
  const lib = $("library");
  lib.replaceChildren();
  if (!list.length) lib.append(node("p", "hint", "没有符合条件的食谱。试试其他关键词，或新建一道菜。"));
  for (const r of list) {
    const card = node("article", "recipe"),
      head = node("div", "row"),
      controls = node("div", "row spread");
    const star = button(
      r.favorite ? "★" : "☆",
      () => {
        if (commit((doc) => (doc.recipes.find((x) => x.id === r.id).favorite = !r.favorite))) library();
      },
      "star action",
      (r.favorite ? "取消收藏" : "收藏") + r.name,
    );
    star.setAttribute("aria-pressed", String(r.favorite));
    head.append(node("strong", "", r.name), star);
    controls.append(button("查看做法", () => detail(r.id)));
    if (slot !== null) {
      const added = week().meals.some((m) => m.slot === slot && m.id === r.id);
      const add = button(
        added ? "已加入" : "＋ 加入本餐",
        () => {
          if (updateWeek((w) => w.meals.push({ slot, id: r.id, people: w.people }))) {
            book();
            $("selected").scrollIntoView({ block: "nearest" });
          }
        },
        "primary",
      );
      add.disabled = added;
      controls.append(add);
    } else controls.append(button("编辑", () => editor(r, false), "action"));
    card.append(
      head,
      node("span", "tag", (r.breakfast ? "早餐" : "午晚餐") + " · " + r.base + " 人份"),
      node("small", "", r.items.map((i) => i.name).join("、")),
      controls,
    );
    lib.append(card);
  }
}
$("query").oninput = library;
$("filter").onchange = library;
function detail(id) {
  selectedId = id;
  const r = recipe(id),
    view = $("detail"),
    top = node("div", "row spread");
  const n = portions(
    week().meals.find((m) => m.slot === slot && m.id === id)?.people ?? (slot === null ? r.base : week().people),
  );
  const ul = node("ul");
  function amounts() {
    ul.replaceChildren(
      ...r.items.map((item) => {
        const li = node("li", "row spread");
        li.append(
          node("span", "", item.name),
          node("strong", "", quantity((item.qty * Number(n.value)) / r.base) + " " + item.unit),
        );
        return li;
      }),
    );
  }
  n.onchange = amounts;
  amounts();
  top.append(
    node("h2", "", r.name),
    n,
    button("编辑食谱", () => editor(r, true)),
  );
  view.replaceChildren(
    top,
    ul,
    node("h2", "", "做法"),
    node("p", "", r.steps || "还没有做法，点击编辑食谱补充。"),
    button("返回选菜", () => page("book")),
  );
  page("detail");
}
function itemFields(item, removable) {
  const row = node("div", "ingredient");
  const name = node("input"),
    qty = node("input");
  name.placeholder = "食材名";
  name.maxLength = 40;
  name.value = item?.name ?? "";
  name.setAttribute("aria-label", "食材名称");
  qty.type = "number";
  qty.min = "0.01";
  qty.max = "100000";
  qty.step = "0.01";
  qty.placeholder = "用量";
  qty.setAttribute("aria-label", "用量");
  qty.value = item?.qty ?? "";
  const unit = options(node("select"), units, item?.unit ?? "克");
  unit.setAttribute("aria-label", "单位");
  row.append(name, qty, unit);
  if (removable) row.append(button("×", () => row.remove(), "error", "删除食材"));
  return row;
}
function readItem(row) {
  const [name, qty, unit] = row.children;
  return { name: name.value.trim(), qty: qty.valueAsNumber, unit: unit.value };
}
function editor(r, returnToRecipe) {
  editing = r?.id ?? null;
  fromDetail = returnToRecipe;
  $("editTitle").textContent = r ? "编辑食谱" : "新建食谱";
  $("name").value = r?.name ?? "";
  options($("base"), levels, r?.base ?? 2, " 人份");
  $("type").value = (r ? r.breakfast : slot !== null && slot % 3 === 0) ? "am" : "pm";
  $("steps").value = r?.steps ?? "";
  $("ingredients").replaceChildren(...(r?.items ?? [null]).map((i) => itemFields(i, true)));
  $("deleteRecipe").hidden = !r;
  page("editor");
}
$("newRecipe").onclick = () => editor(null, false);
$("addItem").onclick = () => {
  if ($("ingredients").children.length >= 30) {
    notify("一道菜最多 30 种食材。", true);
    return;
  }
  $("ingredients").append(itemFields(null, true));
};
$("cancel").onclick = () => (fromDetail ? detail(selectedId) : page("book"));
$("save").onclick = () => {
  const r = {
    id: editing ?? crypto.randomUUID(),
    name: $("name").value.trim(),
    base: Number($("base").value),
    items: Array.from($("ingredients").children, readItem),
    steps: $("steps").value.trim(),
    breakfast: $("type").value === "am",
    favorite: recipe(editing)?.favorite ?? false,
  };
  if (
    commit((doc) => {
      if (editing) doc.recipes[doc.recipes.findIndex((x) => x.id === editing)] = r;
      else doc.recipes.unshift(r);
    })
  ) {
    $("filter").value = "all";
    $("query").value = "";
    if (fromDetail) detail(r.id);
    else page("book");
    notify(slot !== null ? "已保存食谱，点「加入本餐」即可排入菜单。" : "食谱已保存。");
  }
};
$("deleteRecipe").onclick = () => {
  if (data.weeks.some((w) => w.meals.some((m) => m.id === editing))) {
    notify("这道菜已在菜单中，请先从对应餐次移除。", true);
    return;
  }
  if (
    confirm("确定删除「" + recipe(editing).name + "」？") &&
    commit((doc) => (doc.recipes = doc.recipes.filter((r) => r.id !== editing)))
  )
    page("book");
};
function shop() {
  const w = week(),
    rows = shopping(data, w);
  const remaining = rows.filter((r) => !r.checked).length;
  $("shoppingTitle").textContent = "待买 " + remaining + " 项 · 已买 " + (rows.length - remaining) + " 项";
  $("copy").disabled = !remaining;
  $("download").disabled = !rows.length;
  const list = $("items");
  list.replaceChildren();
  if (!rows.length)
    list.append(
      node("p", "hint", "还没有待买食材。先排好菜单，或在下方补充采购项。"),
      button("去排餐", () => page("plan")),
    );
  for (const row of rows) {
    const label = node("label", "purchase");
    const check = node("input");
    check.type = "checkbox";
    check.checked = row.checked;
    check.onchange = () => {
      if (
        updateWeek((w) => {
          if (check.checked) w.checks.push(row.token);
          else w.checks = w.checks.filter((k) => k !== row.token);
        })
      )
        shop();
      else check.checked = row.checked;
    };
    const name = node("span", "", row.name);
    name.append(node("small", "", Array.from(row.sources).join("、")));
    label.append(check, name, node("b", "", row.amount));
    list.append(label);
  }
  $("extras").replaceChildren(
    ...w.extras.map((e, i) => {
      const row = node("div", "row spread");
      row.append(
        node("span", "", e.name + " · " + e.qty + " " + e.unit),
        button("移除", () => {
          if (updateWeek((w) => w.extras.splice(i, 1))) shop();
        }),
      );
      return row;
    }),
  );
}
$("extra").append(itemFields(null, false));
$("addExtra").onclick = () => {
  const item = readItem($("extra").firstElementChild);
  if (updateWeek((w) => w.extras.push(item))) {
    $("extra").replaceChildren(itemFields(null, false));
    shop();
  }
};
function download(content, name, type) {
  const a = node("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function listText(onlyPending) {
  const rows = shopping(data, week()).filter((r) => !onlyPending || !r.checked);
  return [
    "购物清单 · " + $("dates").textContent,
    ...rows.map((r) => (r.checked ? "[已买] " : "[ ] ") + r.name + " " + r.amount),
  ].join("\n");
}
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(listText(true));
    notify("已复制待买食材。");
  } catch {
    notify("浏览器未允许复制，请使用导出清单。", true);
  }
};
$("download").onclick = () => download(listText(false), "购物清单-" + start + ".txt", "text/plain;charset=utf-8");
$("export").onclick = () =>
  download(snapshot ?? JSON.stringify(data), "mealie-" + today() + ".json", "application/json");
$("restore").onchange = async () => {
  const input = $("restore"),
    file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 4000000) throw Error();
    const restored = validate(JSON.parse(await file.text()));
    if (
      !confirm(
        "使用备份中的 " +
          restored.recipes.length +
          " 道食谱和 " +
          restored.weeks.length +
          " 周记录替换当前所有菜单数据？",
      )
    )
      return;
    if (
      commit((next) => {
        next.recipes = restored.recipes;
        next.weeks = restored.weeks;
      })
    ) {
      $("query").value = "";
      $("filter").value = "all";
      start = monday(today());
      page("plan");
      notify("已恢复备份，可切换周次查看菜单。");
    }
  } catch {
    notify("备份内容无效或超过 4 MB，原记录未更改。", true);
  }
};
page("plan", false);
