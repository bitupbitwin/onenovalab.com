// IT-Tools, GPL-3.0-only. OneNova Lab browser adaptation, 2026-12-12.
import { convertBase, transcode, createIds } from "./model.js";
const $ = (id) => document.getElementById(id);
function status(text = "", error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    status("已复制到剪贴板。");
  } catch {
    status("未取得剪贴板权限，请选中结果后手动复制。", true);
  }
}
const outputs = [
  [2, "二进制"],
  [8, "八进制"],
  [10, "十进制"],
  [16, "十六进制"],
].map(([base, name]) => {
  const item = document.createElement("div");
  item.className = "result";
  const head = document.createElement("div");
  head.className = "row spread";
  const label = document.createElement("strong");
  label.textContent = name;
  const output = document.createElement("output");
  output.setAttribute("aria-label", name);
  const button = document.createElement("button");
  button.textContent = "复制";
  button.setAttribute("aria-label", "复制" + name);
  button.onclick = () => copy(output.value);
  head.append(label, button);
  item.append(head, output);
  $("bases").append(item);
  return { base, button, output };
});
function bases() {
  status();
  $("metric").textContent = "";
  const value = $("digits").value.trim();
  for (const { output, button } of outputs) {
    output.value = "—";
    button.disabled = true;
  }
  if (!value) return;
  try {
    for (const { base, output, button } of outputs) {
      output.value = convertBase(value, Number($("radix").value), base);
      button.disabled = false;
      if (base === 2) $("metric").textContent = "绝对值位长 · " + output.value.replace("-", "").length + " bit";
    }
  } catch (e) {
    status(e.message, true);
  }
}
function codec() {
  status();
  const value = $("input").value;
  $("metric").textContent = new TextEncoder().encode(value).length + " B";
  $("output").value = "";
  try {
    $("output").value = transcode(value, $("format").value, $("direction").value === "decode");
  } catch (e) {
    status(e.message, true);
  }
  $("copyText").disabled = !$("output").value;
  $("swap").disabled = !$("output").value || ($("direction").value === "decode" && $("output").value.length > 32768);
}
function generate() {
  status();
  $("ids").value = "";
  try {
    $("ids").value = createIds($("amount").valueAsNumber);
  } catch (e) {
    status(e.message, true);
  }
  $("copyIds").disabled = !$("ids").value;
}
for (const button of document.querySelectorAll("nav button")) {
  button.onclick = () => {
    status();
    const page = button.dataset.page;
    for (const tab of document.querySelectorAll("nav button")) {
      const active = tab === button;
      tab.setAttribute("aria-pressed", String(active));
      $(tab.dataset.page).hidden = !active;
    }
    if (page === "integer") bases();
    if (page === "codec") codec();
    if (page === "uuid") {
      $("metric").textContent = "UUID · v4";
      if (!$("ids").value) generate();
    }
  };
}
$("integer").oninput = bases;
$("clear").onclick = () => {
  $("digits").value = "";
  $("digits").focus();
  bases();
};
$("codec").oninput = codec;
$("swap").onclick = () => {
  $("input").value = $("output").value;
  $("direction").value = $("direction").value === "encode" ? "decode" : "encode";
  codec();
};
$("generate").onclick = generate;
$("copyText").onclick = () => copy($("output").value);
$("copyIds").onclick = () => copy($("ids").value);
bases();
