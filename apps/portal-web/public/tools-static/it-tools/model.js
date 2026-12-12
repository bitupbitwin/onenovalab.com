// IT-Tools by CorentinTh and contributors, GPL-3.0-only.
// Adapted by OneNova Lab, 2026-12-12. See /open-source/it-tools/NOTICE.txt.
const digits = "0123456789abcdef";
const prefixes = { 2: "0b", 8: "0o", 16: "0x" };
export function convertBase(value, fromBase, toBase) {
  let text = value.trim().toLowerCase();
  const negative = text.startsWith("-");
  text = text.replace(/^[-+]/, "");
  if (prefixes[fromBase] && text.startsWith(prefixes[fromBase])) text = text.slice(2);
  if (!text || text.length > 2048) throw new Error("请输入 1 至 2048 位整数。");
  const range = digits.slice(0, fromBase);
  let decimal = 0n;
  for (const c of text) {
    const n = range.indexOf(c);
    if (n < 0) throw new Error("输入中含有当前进制不支持的字符，请检查进制和数字。");
    decimal = decimal * BigInt(fromBase) + BigInt(n);
  }
  return (negative ? -decimal : decimal).toString(toBase).toUpperCase();
}

function asUtf8(bytes) {
  // Retain an initial U+FEFF when decoding user data.
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}
export function transcode(value, format, decode) {
  if (value.length > (decode ? 1200000 : 32768)) throw new Error("输入超出长度限制。");
  if (!value) return "";
  try {
    if (format === "url") return decode ? decodeURIComponent(value) : encodeURIComponent(value);
    if (format === "entity") {
      if (!decode) return Array.from(value, (c) => "&#" + c.codePointAt(0) + ";").join("");
      if (!/^(?:&#\d{1,7};)+$/.test(value)) throw Error();
      return value.replace(/&#(\d+);/g, (_, n) => {
        if (n >= 0xd800 && n <= 0xdfff) throw Error();
        return String.fromCodePoint(Number(n));
      });
    }
    if (!decode) {
      const bytes = new TextEncoder().encode(value);
      if (format === "binary") return Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
      const base64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
      return format === "safe" ? base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "") : base64;
    }
    let data = value.replace(/\s+/g, "");
    if (format === "binary") {
      if (!/^[01]+$/.test(data) || data.length % 8) throw Error();
      return asUtf8(Uint8Array.from(data.match(/.{8}/g), (byte) => Number.parseInt(byte, 2)));
    }
    if (format === "safe") data = data.replaceAll("-", "+").replaceAll("_", "/");
    return asUtf8(Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0)));
  } catch {
    throw new Error("转换失败，请检查输入格式、方向和 UTF-8 编码。");
  }
}

export function createIds(count) {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error("请输入 1 至 100 之间的整数。");
  return Array.from({ length: count }, () => crypto.randomUUID()).join("\n");
}
