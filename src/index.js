// opera-masque-worker 入口：路由 / 认证 / 订阅输出 / 管理 API / Cron
import { VERSION, b64utf8, clampInt, fetchWithTimeout, json, readJson, safeEqual } from "./util.js";
import { SNI_PRESETS, DEFAULT_SNI, normalizeSni, resolveSni } from "./sni.js";
import { buildShadowrocketLinks, buildUsqueConfig, VG_COUNTRY_KEYS } from "./config.js";
import { VPNGATE_COUNTRY_META, handleVpngateRequest } from "./vpngate.js";
import {
  makeCred, checkPassword, signToken, verifyToken, verifyAnyToken, listTokens, createToken, revokeToken,
  touchToken, readCookie, loginAllowed, registerLoginFailure, clearLoginFailures, normalizePath, validatePassword,
  accessPassword, accessGateKey, checkAccess, gateCookieHeader
} from "./auth.js";
import {
  K_CRED, K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR, K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_CLAIM,
  DEFAULT_SETTINGS, getSettings, saveSettings, patchSettings, addLog, getLogs, registerWarpToKv, registerInnerToKv, rebuild,
  ensureConfig, normalizeCc, normalizeOuterCc, normalizeBbrProfile
} from "./store.js";
import { runDiagnose } from "./diagnose.js";
import { sendNotify, notifyAsync } from "./notify.js";
import { renderShell } from "./ui.js";

const COOKIE = "om_session";
const COOKIE_MAX_AGE = 30 * 24 * 3600;

const SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};
const CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

function htmlRes(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": CSP, ...SEC_HEADERS }
  });
}
function notFound() {
  return new Response("Not Found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", ...SEC_HEADERS } });
}
function cookieHeader(token) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`;
}
function checkCsrf(req, url) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return { ok: false, error: "跨站请求被拒绝" };
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return { ok: false, error: "Origin 不匹配" };
  return { ok: true };
}
async function sha256hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- 订阅响应 ----------
function subBaseHeaders(settings) {
  return {
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "profile-title": "base64:" + b64utf8(settings.profileName),
    "profile-update-interval": String(settings.updateInterval)
  };
}

async function handleSubscription(req, env, ctx, url, settings) {
  const cred = await env.KV.get(K_CRED, "json");
  if (!cred) return notFound();
  const cookie = readCookie(req, COOKIE);
  const authed = !!(cookie && (await verifyToken(cred, cookie, true)));
  let matched = null;
  if (!authed) {
    const token = url.searchParams.get("token") || "";
    if (!token) return notFound();
    matched = await verifyAnyToken(env, cred, token, settings.tokenNeverExpire);
    if (!matched) return notFound();
  }
  if (matched && matched.kind === "token" && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(touchToken(env, matched.id).catch(() => {}));
  }
  const origin = url.origin;
  const yaml = await ensureConfig(env, { ctx, origin });
  if (!yaml) {
    return new Response("# 尚未注册 WARP 或尚未生成订阅，请打开管理面板完成初始化\n", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...SEC_HEADERS }
    });
  }
  const target = String(url.searchParams.get("target") || "clash").toLowerCase();
  if (target === "shadowrocket" || target === "sr") {
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return notFound();
    const text = buildShadowrocketLinks(warp, { sni: resolveSni(settings) });
    return new Response(text, {
      status: 200,
      headers: {
        ...subBaseHeaders(settings),
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": 'inline; filename="opera-masque-shadowrocket.txt"'
      }
    });
  }
  if (target === "usque") {
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return notFound();
    const cfg = buildUsqueConfig(warp, { sni: resolveSni(settings) });
    return new Response(JSON.stringify(cfg, null, 2) + "\n", {
      status: 200,
      headers: {
        ...subBaseHeaders(settings),
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'inline; filename="usque-config.json"'
      }
    });
  }
  // 默认：Clash YAML
  const headers = { ...subBaseHeaders(settings), "content-type": "text/yaml; charset=utf-8", "content-disposition": `inline; filename="${settings.subPath}.yaml"` };
  const etag = `"${(await sha256hex(yaml)).slice(0, 20)}"`;
  headers.etag = etag;
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  if (settings.quotaGB > 0) {
    const total = settings.quotaGB * 1024 ** 3;
    const expire = settings.expireDate ? Math.floor(new Date(`${settings.expireDate}T23:59:59Z`).getTime() / 1000) : 0;
    headers["subscription-userinfo"] = `upload=0; download=0; total=${total}; expire=${expire}`;
  }
  return new Response(yaml, { status: 200, headers });
}

// ---------- 概览数据（管理页 boot 与 /api/overview 共用） ----------
async function buildOverview(env, { url, cred, settings }) {
  const [state, warp, warpInner, logs, tokens, lastErr] = await Promise.all([
    env.KV.get(K_STATE, "json"),
    env.KV.get(K_WARP, "json"),
    env.KV.get(K_WARP_INNER, "json"),
    getLogs(env),
    listTokens(env),
    env.KV.get(K_ERR, "json")
  ]);
  const defaultToken = await signToken(cred, settings.tokenNeverExpire);
  const accessPw = accessPassword(env);
  const pwq = accessPw ? `&pw=${encodeURIComponent(accessPw)}` : "";
  const base = `${url.origin}/${settings.subPath}?token=${encodeURIComponent(defaultToken)}${pwq}`;
  const safeWarp = (w) => (w && w.privateKey ? { deviceId: w.deviceId, ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt, hasKey: true } : null);
  return {
    mode: "app",
    version: VERSION,
    origin: url.origin,
    host: url.host,
    subPath: settings.subPath,
    defaultToken,
    links: {
      clash: base,
      shadowrocket: `${base}&target=shadowrocket`,
      usque: `${base}&target=usque`
    },
    tokens: tokens.map((t) => ({ id: t.id, name: t.name, note: t.note || "", createdAt: t.createdAt, expiresAt: t.expiresAt || null, lastUsedAt: t.lastUsedAt || null })),
    settings,
    state: state || null,
    warp: safeWarp(warp),
    warpInner: safeWarp(warpInner),
    logs: logs.slice(0, 120),
    lastError: lastErr || null,
    sniPresets: SNI_PRESETS,
    vgCountries: VG_COUNTRY_KEYS.map((c) => [c, VPNGATE_COUNTRY_META[c] || c])
  };
}

// ---------- 用量统计（Cloudflare GraphQL Analytics，可选） ----------
async function getUsage(settings) {
  if (!settings.cfAccountId || !settings.cfApiToken) return { ok: false, error: "请先填写 Account ID 与 API Token" };
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 3600 * 1000);
  const dayStart = since.toISOString().slice(0, 10);
  const dayEnd = now.toISOString().slice(0, 10);
  const query = `query($acc:String!,$start:Time!,$end:Time!,$d1:Date!,$d2:Date!){
  viewer { accounts(filter:{accountTag:$acc}) {
    workersInvocationsAdaptive(limit:100, filter:{datetime_geq:$start, datetime_leq:$end}) { sum { requests errors subrequests } }
    kvOperationsAdaptiveGroups(limit:100, filter:{date_geq:$d1, date_leq:$d2}) { sum { requests } dimensions { actionType } }
  } }
}`;
  try {
    const r = await fetchWithTimeout(
      "https://api.cloudflare.com/client/v4/graphql",
      {
        method: "POST",
        headers: { authorization: `Bearer ${settings.cfApiToken}`, "content-type": "application/json" },
        body: JSON.stringify({ query, variables: { acc: settings.cfAccountId, start: since.toISOString(), end: now.toISOString(), d1: dayStart, d2: dayEnd } })
      },
      10000
    );
    const j = await r.json();
    if (Array.isArray(j.errors) && j.errors.length) return { ok: false, error: j.errors.map((e) => e.message).join("; ").slice(0, 300) };
    const acc = j?.data?.viewer?.accounts?.[0];
    if (!acc) return { ok: false, error: "未找到该 Account（请检查 Account ID 与 Token 的 Workers Analytics 读取权限）" };
    const reqs = (acc.workersInvocationsAdaptive || []).reduce((a, x) => a + (x.sum?.requests || 0), 0);
    const errs = (acc.workersInvocationsAdaptive || []).reduce((a, x) => a + (x.sum?.errors || 0), 0);
    const kv = {};
    for (const x of acc.kvOperationsAdaptiveGroups || []) {
      const t = x.dimensions?.actionType || "other";
      kv[t] = (kv[t] || 0) + (x.sum?.requests || 0);
    }
    const kvWrite = kv.write || 0;
    const kvRead = Object.entries(kv).filter(([k]) => k !== "write").reduce((a, [, v]) => a + v, 0);
    return {
      ok: true,
      items: [
        { label: "Workers 请求（近 24h，免费版 100,000/天）", value: reqs, limit: 100000 },
        { label: "Workers 错误（近 24h）", value: errs, limit: Math.max(1000, reqs) },
        { label: "KV 读取（今日，免费版 100,000/天）", value: kvRead, limit: 100000 },
        { label: "KV 写入（今日，免费版 1,000/天）", value: kvWrite, limit: 1000 }
      ]
    };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

// ---------- 更新检查 ----------
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/, "").split(".").map(Number);
  const pb = String(b).replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
async function checkUpdate(env) {
  const repo = env && env.UPDATE_REPO ? String(env.UPDATE_REPO) : "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: "未配置更新源（在 Worker 变量里设置 UPDATE_REPO=用户名/仓库名 后可检查 GitHub Release）" };
  }
  try {
    const r = await fetchWithTimeout(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { "user-agent": "opera-masque-worker", accept: "application/vnd.github+json" }
    }, 8000);
    if (!r.ok) return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: `更新源返回 HTTP ${r.status}` };
    const j = await r.json();
    const latest = String(j.tag_name || "").replace(/^v/, "");
    return { ok: true, hasUpdate: !!latest && cmpVersion(latest, VERSION) > 0, current: VERSION, latest, url: j.html_url || "" };
  } catch (e) {
    return { ok: true, hasUpdate: false, current: VERSION, latest: "", note: "检查更新失败：" + String(e?.message || e) };
  }
}

// ---------- 管理 API ----------
async function handleApi(req, env, ctx, url, path, method, { cred, settings, ip }) {
  const origin = url.origin;

  // ===== GET =====
  if (method === "GET" || method === "HEAD") {
    if (path === "/api/overview") return json(await buildOverview(env, { url, cred, settings }));
    if (path === "/api/state") {
      const state = await env.KV.get(K_STATE, "json");
      return json({ ok: true, state: state || null, settings, version: VERSION });
    }
    if (path === "/api/logs") return json({ ok: true, logs: await getLogs(env) });
    if (path === "/api/tokens") return json({ ok: true, tokens: await listTokens(env) });
    if (path === "/api/diagnose") return json({ ok: true, items: await runDiagnose(env, { host: url.hostname }) });
    if (path === "/api/usage") return json(await getUsage(settings));
    if (path === "/api/check-update") return json(await checkUpdate(env));
    if (path === "/api/backup") {
      const secrets = url.searchParams.get("secrets") === "1";
      const backupSettings = { ...settings };
      if (!secrets) {
        backupSettings.tgToken = "";
        backupSettings.cfApiToken = "";
        backupSettings.webhookUrl = "";
        backupSettings.vgToken = "";
      }
      const backup = { version: VERSION, exportedAt: new Date().toISOString(), settings: backupSettings, tokens: await listTokens(env) };
      if (secrets) {
        backup.warp = await env.KV.get(K_WARP, "json");
        backup.warpInner = await env.KV.get(K_WARP_INNER, "json");
      }
      return json({ ok: true, backup });
    }
    return json({ ok: false, error: "Not Found" }, 404);
  }
  if (method !== "POST") return json({ ok: false, error: "Method Not Allowed" }, 405);

  const body = await readJson(req);

  // ===== 动作 =====
  if (path === "/api/actions/register-warp" || path === "/api/register-warp") {
    const w = await registerWarpToKv(env, "cf-worker");
    await addLog(env, "warp", `注册外层 WARP 成功：${w.ipv4 || "-"}`);
    return json({ ok: true, warp: { ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt } });
  }
  if (path === "/api/actions/register-inner") {
    const w = await registerInnerToKv(env);
    await addLog(env, "warp", `注册内层 WARP 成功：${w.ipv4 || "-"}`);
    return json({ ok: true, warpInner: { ipv4: w.ipv4, ipv6: w.ipv6, registeredAt: w.registeredAt } });
  }
  if (path === "/api/actions/reset-warp" || path === "/api/reset-warp") {
    await env.KV.delete(K_WARP);
    await env.KV.delete(K_WARP_CD);
    const w = await registerWarpToKv(env, "cf-worker");
    await addLog(env, "warp", `重注册外层 WARP：${w.ipv4 || "-"}`, "warn");
    return json({ ok: true });
  }
  if (path === "/api/actions/refresh" || path === "/api/refresh") {
    try {
      const state = await rebuild(env, { ctx, origin, trigger: "manual" });
      await addLog(env, "refresh", `手动重建：${state.stats.combos} 个组合节点 · 落地 ${state.stats.landings}`);
      return json({ ok: true, state });
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 502);
    }
  }
  if (path === "/api/actions/notify-test") {
    const sent = await sendNotify(settings, "测试通知", `来自管理面板的测试消息（${new Date().toISOString()}）`);
    return json({ ok: true, sent });
  }

  // 设置类修改后统一重建，重建失败不丢设置、只在响应里带 warning
  const applyAndRebuild = async (patch, logType, logMsg) => {
    const next = await patchSettings(env, patch);
    await addLog(env, logType, logMsg);
    let warning = "";
    try {
      const st = await rebuild(env, { ctx, origin, trigger: logType });
      if (st.warnings && st.warnings.length) warning = st.warnings.join("；");
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning, settings: next });
  };

  if (path === "/api/settings/sni" || path === "/api/sni") {
    const preset = String(body.sniPreset || DEFAULT_SNI);
    if (!SNI_PRESETS.some((p) => p.value === preset)) return json({ ok: false, error: "未知的 SNI 预设" }, 400);
    let sniCustom = settings.sniCustom;
    if (preset === "custom") {
      const n = normalizeSni(body.sniCustom);
      if (!n) return json({ ok: false, error: "自定义 SNI 不是合法域名（只填主机名，如 example.com）" }, 400);
      sniCustom = n;
    }
    return applyAndRebuild({ sniPreset: preset, sniCustom }, "sni", `SNI 切换为 ${preset === "custom" ? sniCustom : preset}`);
  }
  if (path === "/api/settings/congestion" || path === "/api/congestion") {
    const ccMode = normalizeCc(body.ccMode);
    const outerCc = normalizeOuterCc(body.outerCc);
    const bbrProfile = normalizeBbrProfile(body.bbrProfile);
    return applyAndRebuild({ ccMode, outerCc, bbrProfile }, "congestion", `拥塞控制：${ccMode} / 外层 ${outerCc || "off"} / ${bbrProfile}`);
  }
  if (path === "/api/settings/transport") {
    const ipv6 = !!body.ipv6, udp = !!body.udp, mtu = clampInt(body.mtu, 1200, 1500, 1280);
    return applyAndRebuild({ ipv6, udp, mtu }, "transport", `传输：ipv6=${ipv6} udp=${udp} mtu=${mtu}`);
  }
  if (path === "/api/settings/general") {
    const mode = body.mode === "warp" ? "warp" : "mom";
    return applyAndRebuild({ mode }, "mode", `运行模式切换为 ${mode === "mom" ? "MoM 全家桶" : "基础 MASQUE"}`);
  }
  if (path === "/api/settings/routing") {
    if (body.ruleSource === "custom" && !/^https:\/\//i.test(String(body.rulePrefix || ""))) {
      return json({ ok: false, error: "自定义规则源前缀必须以 https:// 开头" }, 400);
    }
    const patch = {
      rulesetMode: body.rulesetMode,
      adblock: !!body.adblock,
      ruleSource: body.ruleSource,
      rulePrefix: body.rulePrefix,
      customRules: body.customRules,
      prettyNames: !!body.prettyNames,
      groupIcons: !!body.groupIcons,
      updateInterval: body.updateInterval,
      profileName: body.profileName
    };
    return applyAndRebuild(patch, "routing", `分流设置更新（档位 ${patch.rulesetMode}，广告拦截 ${patch.adblock ? "开" : "关"}）`);
  }
  if (path === "/api/settings/vpngate") {
    const patch = {
      vgEnabled: !!body.vgEnabled,
      vgUseWarp: !!body.vgUseWarp,
      vgResidential: !!body.vgResidential,
      vgLimit: clampInt(body.vgLimit, 1, 30, 15)
    };
    for (const c of VG_COUNTRY_KEYS) patch[`vg${c}`] = !!body[`vg${c}`];
    return applyAndRebuild(patch, "vpngate", `VPNGate 设置更新（${patch.vgEnabled ? "启用" : "关闭"}，每国家上限 ${patch.vgLimit}）`);
  }
  if (path === "/api/settings/sub-path" || path === "/api/sub-path") {
    const sp = normalizePath(body.subPath);
    if (!sp) return json({ ok: false, error: "路径只允许 1–64 位字母、数字、下划线、连字符，且不能是保留字（api / login / logout / setup）" }, 400);
    await patchSettings(env, { subPath: sp });
    await addLog(env, "settings", `订阅路径修改为 /${sp}`);
    return json({ ok: true, subPath: sp });
  }
  if (path === "/api/settings/security" || path === "/api/token-expire") {
    const val = body.tokenNeverExpire !== undefined ? body.tokenNeverExpire : body.neverExpire;
    const on = val !== false;
    await patchSettings(env, { tokenNeverExpire: on });
    await addLog(env, "settings", `主令牌永不过期：${on ? "开" : "关"}`);
    return json({ ok: true });
  }
  if (path === "/api/settings/notify") {
    await patchSettings(env, { tgToken: body.tgToken, tgChat: body.tgChat, webhookUrl: body.webhookUrl });
    await addLog(env, "settings", "通知设置已更新");
    return json({ ok: true });
  }
  if (path === "/api/settings/usage") {
    await patchSettings(env, { cfAccountId: body.cfAccountId, cfApiToken: body.cfApiToken });
    await addLog(env, "settings", "用量统计设置已更新");
    return json({ ok: true });
  }
  if (path === "/api/password") {
    if (!(await checkPassword(cred, String(body.current || "")))) return json({ ok: false, error: "当前密码不正确" }, 401);
    const vp = validatePassword(body.next);
    if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
    const nextCred = await makeCred(String(body.next));
    await env.KV.put(K_CRED, JSON.stringify(nextCred));
    await env.KV.delete(K_TOKENS);
    await clearLoginFailures(env, ip);
    await addLog(env, "password", "管理密码已修改，所有订阅 Token 与登录态失效", "warn");
    return json({ ok: true });
  }
  if (path === "/api/tokens") {
    const days = clampInt(body.days, 0, 3650, 0);
    const created = await createToken(env, cred, { name: body.name, days });
    await addLog(env, "token", `创建附加 Token：${created.record.name}${days ? `（${days} 天）` : "（永久）"}`);
    const accessPw = accessPassword(env);
    const link = `${origin}/${settings.subPath}?token=${encodeURIComponent(created.token)}${accessPw ? `&pw=${encodeURIComponent(accessPw)}` : ""}`;
    return json({ ok: true, record: created.record, link });
  }
  if (path === "/api/tokens/revoke") {
    const ok = await revokeToken(env, String(body.id || ""));
    if (ok) await addLog(env, "token", "吊销了一个附加 Token", "warn");
    return json({ ok: true });
  }
  if (path === "/api/logs/clear") {
    await env.KV.delete(K_LOGS);
    return json({ ok: true });
  }
  if (path === "/api/restore") {
    const b = body.backup;
    if (!b || typeof b !== "object" || Array.isArray(b)) return json({ ok: false, error: "备份内容为空或格式不正确" }, 400);
    const src = b.settings && typeof b.settings === "object" ? b.settings : {};
    const next = { ...settings };
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k === "siteOrigin" || k === "vgToken") continue;
      if (Object.prototype.hasOwnProperty.call(src, k)) next[k] = src[k];
    }
    await saveSettings(env, next);
    if (Array.isArray(b.tokens)) await env.KV.put(K_TOKENS, JSON.stringify(b.tokens.slice(0, 20)));
    if (b.warp && b.warp.privateKey && b.warp.peerPublicKey) {
      await env.KV.put(K_WARP, JSON.stringify({ ...b.warp, registeredAt: b.warp.registeredAt || new Date().toISOString() }));
    }
    if (b.warpInner && b.warpInner.privateKey && b.warpInner.peerPublicKey) {
      await env.KV.put(K_WARP_INNER, JSON.stringify({ ...b.warpInner, registeredAt: b.warpInner.registeredAt || new Date().toISOString() }));
    }
    await addLog(env, "restore", "从备份恢复设置");
    let warning = "";
    try {
      if (await env.KV.get(K_WARP, "json")) await rebuild(env, { ctx, origin, trigger: "restore" });
    } catch (e) {
      warning = String(e?.message || e);
    }
    return json({ ok: true, warning });
  }
  if (path === "/api/reset") {
    if (body.scope === "all") {
      const keys = [K_CRED, "settings", K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR, K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_CLAIM, "stat:usage:cache"];
      await Promise.all(keys.map((k) => env.KV.delete(k)));
      return json({ ok: true });
    }
    await env.KV.delete("settings");
    await addLog(env, "reset", "设置已重置为默认", "warn");
    return json({ ok: true });
  }
  return json({ ok: false, error: "Not Found" }, 404);
}

// ---------- Worker 入口 ----------
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();
    const ip = req.headers.get("cf-connecting-ip") || "0.0.0.0";
    try {
      if (!env || !env.KV) return htmlRes(renderShell({ mode: "nokv" }), 500);

      // 访问密码门禁（可选环境变量 ACCESS_PASSWORD）：/api/vpngate 有独立内部 Token，不参与门禁
      if (path !== "/api/vpngate") {
        const gate = await checkAccess(req, env, url);
        if (gate.required) {
          if (path === "/gate" && method === "POST") {
            const allowed = await loginAllowed(env, ip);
            if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
            const body = await readJson(req);
            if (!safeEqual(String(body.password || ""), accessPassword(env))) {
              const n = await registerLoginFailure(env, ip);
              await addLog(env, "gate", `访问密码错误（第 ${n} 次）`, "warn");
              return json({ ok: false, error: "访问密码错误" }, 401);
            }
            await clearLoginFailures(env, ip);
            return json({ ok: true }, 200, { "set-cookie": gateCookieHeader(await accessGateKey(env)) });
          }
          if (!gate.ok) {
            if (path === "/api" || path.startsWith("/api/")) return json({ ok: false, error: "需要访问密码" }, 401);
            if (method === "GET" && (path === "/" || path === "/login" || path === "/setup" || path === "/gate")) {
              return htmlRes(renderShell({ mode: "gate" }));
            }
            return notFound();
          }
          if (path === "/gate" && method === "GET") {
            return new Response(null, { status: 302, headers: { location: "/", ...SEC_HEADERS } });
          }
        }
      }

      const settings = await getSettings(env);

      // VPNGate 节点源：内部 Token 鉴权 + 5 分钟缓存
      if (path === "/api/vpngate") {
        if (method !== "GET" && method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: SEC_HEADERS });
        const tk = url.searchParams.get("token") || "";
        const ok = settings.mode === "mom" && settings.vgEnabled && settings.vgToken && safeEqual(tk, settings.vgToken);
        if (!ok) return notFound();
        return await handleVpngateRequest(req, ctx);
      }

      // 订阅路径（Clash / Shadowrocket / usque）
      if (path === `/${settings.subPath}` && (method === "GET" || method === "HEAD")) {
        return await handleSubscription(req, env, ctx, url, settings);
      }

      if (path === "/logout") {
        return new Response(null, {
          status: 302,
          headers: { location: "/", "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, ...SEC_HEADERS }
        });
      }

      if (path === "/login" && method === "POST") {
        const allowed = await loginAllowed(env, ip);
        if (!allowed.ok) return json({ ok: false, error: `尝试次数过多，请 ${allowed.retry} 秒后再试` }, 429);
        const cred = await env.KV.get(K_CRED, "json");
        const body = await readJson(req);
        if (!cred || !(await checkPassword(cred, String(body.password || "")))) {
          const n = await registerLoginFailure(env, ip);
          await addLog(env, "login", `登录失败（第 ${n} 次）`, "warn");
          if (n >= 8) notifyAsync(env, ctx, settings, "登录限速", `IP ${ip} 连续失败 ${n} 次，已触发 15 分钟限流`);
          return json({ ok: false, error: "密码错误" }, 401);
        }
        await clearLoginFailures(env, ip);
        const token = await signToken(cred, true);
        await addLog(env, "login", "登录成功");
        return json({ ok: true }, 200, { "set-cookie": cookieHeader(token) });
      }

      if (path === "/api/setup" && method === "POST") {
        if (await env.KV.get(K_CRED)) return json({ ok: false, error: "面板已初始化" }, 409);
        const body = await readJson(req);
        const vp = validatePassword(body.password);
        if (!vp.ok) return json({ ok: false, error: vp.msg }, 400);
        const claim = await env.KV.get(K_CLAIM);
        if (claim && Date.now() - Number(claim) < 30000) return json({ ok: false, error: "初始化进行中，请稍后重试" }, 409);
        await env.KV.put(K_CLAIM, String(Date.now()), { expirationTtl: 60 });
        try {
          const cred = await makeCred(String(body.password));
          await env.KV.put(K_CRED, JSON.stringify(cred));
          await env.KV.delete(K_CLAIM);
          const token = await signToken(cred, true);
          await addLog(env, "setup", "管理面板初始化完成");
          return json({ ok: true }, 200, { "set-cookie": cookieHeader(token) });
        } catch (e) {
          await env.KV.delete(K_CLAIM);
          throw e;
        }
      }

      const cred = await env.KV.get(K_CRED, "json");
      if (!cred) {
        if (path === "/" && method === "GET") return htmlRes(renderShell({ mode: "setup" }));
        return notFound();
      }

      const cookie = readCookie(req, COOKIE);
      const authed = !!(cookie && (await verifyToken(cred, cookie, true)));

      if (path === "/" && method === "GET") {
        if (!authed) return htmlRes(renderShell({ mode: "login" }));
        const boot = await buildOverview(env, { url, cred, settings });
        return htmlRes(renderShell({ mode: "app", boot }));
      }

      if (path === "/api" || path.startsWith("/api/")) {
        if (!authed) return json({ ok: false, error: "未登录" }, 401);
        if (method !== "GET" && method !== "HEAD") {
          const csrf = checkCsrf(req, url);
          if (!csrf.ok) return json({ ok: false, error: csrf.error }, 403);
        }
        return await handleApi(req, env, ctx, url, path, method, { cred, settings, ip });
      }

      return notFound();
    } catch (e) {
      return json({ ok: false, error: String(e?.message || e) }, 500);
    }
  },

  // Cron Trigger：定时重建（wrangler.toml [triggers] crons）
  async scheduled(event, env, ctx) {
    if (!env || !env.KV) return;
    const warp = await env.KV.get(K_WARP, "json");
    if (!warp || !warp.privateKey) return;
    try {
      const state = await rebuild(env, { ctx, trigger: "cron" });
      await addLog(env, "cron", `定时重建：${state.stats.combos} 个组合节点`);
    } catch {
      /* rebuild 已记录错误并推送通知 */
    }
  }
};