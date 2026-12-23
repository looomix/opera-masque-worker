export const VERSION = "2.2.0";
export const BUILD_TAG = "opera-masque-worker/2";

export const enc = new TextEncoder();

export const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

export function b64utf8(str) {
  return b64(enc.encode(String(str)));
}

export function randB64(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return b64(a);
}

export function randHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function clampInt(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

export function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** 恒等比较（长度不同也不提前返回） */
export function safeEqual(a, b) {
  const x = enc.encode(String(a ?? ""));
  const y = enc.encode(String(b ?? ""));
  const n = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

/** 安全解析 JSON 请求体（大小上限 64KB） */
export async function readJson(req) {
  try {
    const text = await req.text();
    if (text.length > 65536) return {};
    const v = JSON.parse(text || "{}");
    return isPlainObject(v) ? v : {};
  } catch {
    return {};
  }
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders
    }
  });
}

export async function fetchWithTimeout(url, init = {}, ms = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function fmtBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
  return `${(v / 1048576).toFixed(2)} MB`;
}