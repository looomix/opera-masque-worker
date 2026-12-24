// 认证、Token、Cookie、登录限速
import { b64, randHex, safeEqual } from "./util.js";
import { K_TOKENS, K_TOKEN_EXP } from "./keys.js";

const ITER = 1e5;
const TTL_MS = 7 * 24 * 3600 * 1e3;

export async function pbkdf2(password, saltB64, iter = ITER) {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, key, 256);
  return b64(bits);
}

export async function makeCred(password) {
  const s = new Uint8Array(16);
  crypto.getRandomValues(s);
  const salt = b64(s);
  return {
    salt,
    iter: ITER,
    hash: await pbkdf2(password, salt, ITER),
    updatedAt: new Date().toISOString()
  };
}

export async function checkPassword(cred, password) {
  if (!cred || !cred.hash) return false;
  const h = await pbkdf2(password, cred.salt, cred.iter || ITER);
  return safeEqual(h, cred.hash);
}

const WEAK_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "password", "password1", "password123", "qwerty123",
  "abc12345", "11111111", "00000000", "admin123", "iloveyou", "letmein1", "welcome1", "cloudflare"
]);

export function validatePassword(pw) {
  const s = String(pw || "");
  if (s.length < 8) return { ok: false, msg: "密码至少 8 位" };
  if (s.length > 128) return { ok: false, msg: "密码最长 128 位" };
  if (WEAK_PASSWORDS.has(s.toLowerCase())) return { ok: false, msg: "这是常见弱密码，请换一个" };
  if (new Set(s).size < 4) return { ok: false, msg: "密码过于简单（字符种类太少）" };
  return { ok: true, msg: "" };
}

export async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return b64(sig).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 默认订阅 token（与原项目格式完全一致，旧链接继续可用）：0.<sig> 或 <exp>.<sig> */
export async function signToken(cred, neverExpire = true) {
  if (neverExpire) return `0.${await hmac(cred.hash, "0")}`;
  const exp = Date.now() + TTL_MS;
  return `${exp}.${await hmac(cred.hash, String(exp))}`;
}

/**
 * 默认令牌（用于概览/订阅链接）：永不过期时固定为 0.<sig>；
 * 7 天有效期时把过期时间持久化到 KV，刷新面板不会每次都生成新的 exp（到期后才自动轮换）。
 */
export async function getDefaultToken(env, cred, neverExpire = true) {
  if (neverExpire) return `0.${await hmac(cred.hash, "0")}`;
  const now = Date.now();
  let exp = Number(await env.KV.get(K_TOKEN_EXP));
  if (!Number.isFinite(exp) || exp <= now || exp > now + TTL_MS + 60e3) {
    exp = now + TTL_MS;
    await env.KV.put(K_TOKEN_EXP, String(exp), { expirationTtl: Math.ceil(TTL_MS / 1000) + 60 });
  }
  return `${exp}.${await hmac(cred.hash, String(exp))}`;
}

export async function clearDefaultTokenExpiry(env) {
  await env.KV.delete(K_TOKEN_EXP);
}

export async function verifyToken(cred, token, neverExpire = true) {
  if (!cred || !cred.hash || !token || !token.includes(".")) return false;
  const i = token.lastIndexOf(".");
  const exp = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (exp === "0") {
    if (!neverExpire) return false;
    return safeEqual(sig, await hmac(cred.hash, "0"));
  }
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(cred.hash, exp));
}

// ---------- 多 Token ----------
// 单条 token 格式：t<id>.<exp>.<sig>；sig = HMAC(cred.hash, "tok:<id>:<exp>")
// 记录存在 KV auth:tokens 数组里，吊销 = 从数组移除（或标记 revoked）
export async function listTokens(env) {
  const raw = (await env.KV.get(K_TOKENS, "json")) || [];
  return Array.isArray(raw) ? raw : [];
}

export async function createToken(env, cred, { name = "", days = 0, note = "" } = {}) {
  const tokens = await listTokens(env);
  if (tokens.length >= 20) throw new Error("最多 20 个附加 Token，请先吊销不用的");
  const id = randHex(6);
  const exp = days > 0 ? Date.now() + days * 86400e3 : 0;
  const sig = await hmac(cred.hash, `tok:${id}:${exp}`);
  const rec = {
    id,
    name: String(name || "").trim().slice(0, 40) || `Token ${tokens.length + 1}`,
    note: String(note || "").trim().slice(0, 120),
    createdAt: new Date().toISOString(),
    expiresAt: exp ? new Date(exp).toISOString() : null,
    lastUsedAt: null
  };
  tokens.unshift(rec);
  await env.KV.put(K_TOKENS, JSON.stringify(tokens));
  return { record: rec, token: `t${id}.${exp}.${sig}` };
}

export async function verifyAnyToken(env, cred, token, neverExpire = true) {
  if (!cred || !cred.hash || !token) return null;
  if (await verifyToken(cred, token, neverExpire)) return { kind: "default", id: null };
  if (!token.startsWith("t")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const id = parts[0].slice(1);
  const exp = parts[1];
  const sig = parts[2];
  if (!/^[0-9a-f]{12}$/.test(id) || !/^\d+$/.test(exp)) return null;
  const tokens = await listTokens(env);
  const rec = tokens.find((t) => t.id === id);
  if (!rec) return null;
  const expectExp = rec.expiresAt ? String(Date.parse(rec.expiresAt)) : "0";
  if (expectExp !== exp) return null;
  if (exp !== "0" && Number(exp) < Date.now()) return null;
  if (!safeEqual(sig, await hmac(cred.hash, `tok:${id}:${exp}`))) return null;
  return { kind: "token", id, rec };
}

export async function revokeToken(env, id) {
  const tokens = await listTokens(env);
  const next = tokens.filter((t) => t.id !== id);
  if (next.length === tokens.length) return false;
  await env.KV.put(K_TOKENS, JSON.stringify(next));
  return true;
}

const TOUCH_THROTTLE_MS = 10 * 60 * 1000;

export async function touchToken(env, id) {
  const tokens = await listTokens(env);
  const rec = tokens.find((t) => t.id === id);
  if (!rec) return;
  const last = rec.lastUsedAt ? Date.parse(rec.lastUsedAt) : 0;
  // 仅在距上次记录超过 10 分钟时写 KV（拉取订阅路径唯一的可选写操作），省写入额度
  if (Date.now() - last < TOUCH_THROTTLE_MS) return;
  rec.lastUsedAt = new Date().toISOString();
  await env.KV.put(K_TOKENS, JSON.stringify(tokens));
}

export function readCookie(req, name) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

// ---------- 登录限速：内存 + KV 双层（KV 读改写非原子，内存层挡住同 isolate 的并发） ----------
// 注意：多机房并发下 KV 计数仍可能被部分绕过；免费版可接受，如需更强限制可配合 Cloudflare Rate Limiting。
const memLimit = new Map();
const MAX_FAIL = 8;
const WINDOW_MS = 15 * 60 * 1000;

export async function loginAllowed(env, ip) {
  const now = Date.now();
  const m = memLimit.get(ip);
  if (m && now - m.start < WINDOW_MS && m.n >= MAX_FAIL) return { ok: false, retry: Math.ceil((WINDOW_MS - (now - m.start)) / 1000) };
  const n = Number((await env.KV.get(`rl:${ip}`)) || 0);
  return n >= MAX_FAIL ? { ok: false, retry: 900 } : { ok: true, retry: 0 };
}

export async function registerLoginFailure(env, ip) {
  const now = Date.now();
  const m = memLimit.get(ip);
  if (!m || now - m.start >= WINDOW_MS) memLimit.set(ip, { start: now, n: 1 });
  else m.n += 1;
  if (memLimit.size > 5000) memLimit.clear();
  const n = Number((await env.KV.get(`rl:${ip}`)) || 0);
  await env.KV.put(`rl:${ip}`, String(n + 1), { expirationTtl: 900 });
  return n + 1;
}

export async function clearLoginFailures(env, ip) {
  memLimit.delete(ip);
  await env.KV.delete(`rl:${ip}`);
}

export function normalizePath(p) {
  const clean = String(p || "").trim().replace(/^\/+|\/+$/g, "");
  if (!clean) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(clean)) return null;
  const reserved = ["login", "logout", "api", "setup", "gate", "favicon.ico"];
  if (reserved.includes(clean.toLowerCase())) return null;
  return clean;
}

// ---------- 访问密码（可选环境变量 ACCESS_PASSWORD）：保护整个站点 + 订阅链接 ----------
// 设置后：所有页面/API/订阅链接都需要先通过访问密码；
//   - 面板：/gate 输入访问密码 → 写入 30 天有效的 gate Cookie
//   - 订阅链接：?pw=<访问密码>（面板生成的链接会自动带上）或请求头 x-access-password
export const GATE_COOKIE = "__Host-om_gate";

export function accessPassword(env) {
  return String((env && env.ACCESS_PASSWORD) || "").trim();
}

export async function accessGateKey(env) {
  const pw = accessPassword(env);
  if (!pw) return "";
  return hmac(pw, "opera-masque-access-gate-v1");
}

export async function checkAccess(req, env, url) {
  const pw = accessPassword(env);
  if (!pw) return { required: false, ok: true };
  const key = await accessGateKey(env);
  const cookie = readCookie(req, GATE_COOKIE);
  if (cookie && safeEqual(cookie, key)) return { required: true, ok: true, via: "cookie" };
  const q = url.searchParams.get("pw") || "";
  if (q && safeEqual(q, pw)) return { required: true, ok: true, via: "query" };
  const h = req.headers.get("x-access-password") || "";
  if (h && safeEqual(h, pw)) return { required: true, ok: true, via: "header" };
  return { required: true, ok: false };
}

export function gateCookieHeader(key) {
  return `${GATE_COOKIE}=${key}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`;
}