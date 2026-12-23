// KV 数据层：设置、WARP 设备、订阅重建、审计日志
import { VERSION, clampInt, randHex } from "./util.js";
import { DEFAULT_SNI, resolveSni, normalizeSni, SNI_PRESETS } from "./sni.js";
import { registerWarp } from "./warp.js";
import { fetchOpera } from "./opera.js";
import { buildConfig, vgCountriesFromSettings, VG_COUNTRY_KEYS } from "./config.js";
import { notifyAsync } from "./notify.js";
import { normalizePath } from "./auth.js";

export const K_WARP = "warp:device";
export const K_WARP_INNER = "warp:device:inner";
export const K_WARP_CD = "warp:cooldown";
export const K_CFG = "config:yaml";
export const K_STATE = "state:meta";
export const K_ERR = "config:lastError";
export const K_CRED = "auth:cred";
export const K_SET = "settings";
export const K_CLAIM = "auth:claim";
export const K_LOCK = "rebuild:lock";
export const K_LANDINGS = "opera:landings";
export const K_LOGS = "logs:audit";
export const K_TOKENS = "auth:tokens";
export const K_USAGE = "stat:usage:cache";

// 按需生成模式：订阅只在首次使用 / 手动刷新 / 修改设置时生成，之后长期有效、不设过期时间，
// 不做定时或过期自动重建（避免无意义的 KV 写入与外部接口调用）。
export const TTL_MS = 0;
export const SKEW_MS = 10 * 60 * 1e3;
export const DEFAULT_SUB = "sub";

export const CC_MODES = ["cubic", "bbr", "bbr3", "reno"];
export const BBR_PROFILES = ["standard", "conservative", "aggressive"];
export const RULESET_MODES = ["full", "lite", "mrs"];
export const RULE_SOURCES = ["github", "jsdelivr", "custom"];
export const MAX_AUDIT_LOGS = 120;

export const DEFAULT_SETTINGS = {
  subPath: DEFAULT_SUB,
  sniPreset: DEFAULT_SNI,
  sniCustom: "",
  tokenNeverExpire: true,
  ccMode: "bbr3",
  outerCc: "bbr",
  bbrProfile: "aggressive",
  // 运行模式：mom = 基础 MASQUE + MasqueOverMasque + VPNGate；warp = 只保留基础 MASQUE
  mode: "mom",
  // 传输
  ipv6: true,
  udp: true,
  mtu: 1280,
  // VPNGate
  vgEnabled: true,
  vgUseWarp: true,
  vgResidential: true,
  vgLimit: 15,
  vgJP: true,
  vgKR: true,
  vgUS: true,
  vgTW: true,
  vgHK: true,
  vgSG: true,
  vgDE: true,
  vgGB: true,
  vgToken: "",
  // 路由
  rulesetMode: "full",
  adblock: true,
  ruleSource: "github",
  rulePrefix: "",
  customRules: "",
  prettyNames: true,
  groupIcons: true,
  // 订阅
  profileName: "Opera × MASQUE",
  updateInterval: 4,
  quotaGB: 0,
  expireDate: "",
  // 通知
  tgToken: "",
  tgChat: "",
  webhookUrl: "",
  // 用量（可选）
  cfAccountId: "",
  cfApiToken: "",
  // 运行时记录
  siteOrigin: ""
};

export function normalizeCc(v) {
  const x = String(v || "").toLowerCase();
  return CC_MODES.includes(x) ? x : "bbr3";
}
export function normalizeOuterCc(v) {
  return String(v || "").toLowerCase() === "bbr" ? "bbr" : "";
}
export function normalizeBbrProfile(v) {
  const x = String(v || "").toLowerCase();
  return BBR_PROFILES.includes(x) ? x : "aggressive";
}

export function resolveTransport(settings) {
  return {
    network: "quic",
    cc: normalizeCc(settings?.ccMode),
    outerCc: normalizeOuterCc(settings?.outerCc),
    bbrProfile: normalizeBbrProfile(settings?.bbrProfile),
    udp: settings?.udp !== false,
    mtu: clampInt(settings?.mtu, 1200, 1500, 1280)
  };
}

export function normalizeSettings(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const out = { ...DEFAULT_SETTINGS };
  out.subPath = normalizePath(s.subPath) || DEFAULT_SUB;
  const preset = String(s.sniPreset || DEFAULT_SNI);
  out.sniPreset = SNI_PRESETS.some((p) => p.value === preset) ? preset : DEFAULT_SNI;
  out.sniCustom = normalizeSni(s.sniCustom) || "";
  out.tokenNeverExpire = s.tokenNeverExpire !== false;
  out.ccMode = normalizeCc(s.ccMode);
  out.outerCc = Object.prototype.hasOwnProperty.call(s, "outerCc") ? normalizeOuterCc(s.outerCc) : "bbr";
  out.bbrProfile = normalizeBbrProfile(s.bbrProfile);
  out.mode = s.mode === "warp" ? "warp" : "mom";
  out.ipv6 = s.ipv6 !== false;
  out.udp = s.udp !== false;
  out.mtu = clampInt(s.mtu, 1200, 1500, 1280);
  out.vgEnabled = s.vgEnabled !== false;
  out.vgUseWarp = s.vgUseWarp !== false;
  out.vgResidential = s.vgResidential !== false;
  out.vgLimit = clampInt(s.vgLimit, 1, 30, 15);
  for (const c of VG_COUNTRY_KEYS) out[`vg${c}`] = s[`vg${c}`] !== false;
  out.vgToken = /^[0-9a-f]{24,64}$/.test(String(s.vgToken || "")) ? String(s.vgToken) : "";
  out.rulesetMode = RULESET_MODES.includes(s.rulesetMode) ? s.rulesetMode : "full";
  out.adblock = s.adblock !== false;
  out.ruleSource = RULE_SOURCES.includes(s.ruleSource) ? s.ruleSource : "github";
  out.rulePrefix = String(s.rulePrefix || "").trim().slice(0, 200);
  if (out.rulePrefix && !/^https:\/\//i.test(out.rulePrefix)) out.rulePrefix = "";
  out.customRules = String(s.customRules || "").slice(0, 4000);
  out.prettyNames = s.prettyNames !== false;
  out.groupIcons = s.groupIcons !== false;
  out.profileName = String(s.profileName || DEFAULT_SETTINGS.profileName).trim().slice(0, 40) || DEFAULT_SETTINGS.profileName;
  out.updateInterval = clampInt(s.updateInterval, 1, 168, 4);
  out.quotaGB = clampInt(s.quotaGB, 0, 100000, 0);
  out.expireDate = /^\d{4}-\d{2}-\d{2}$/.test(String(s.expireDate || "")) ? String(s.expireDate) : "";
  out.tgToken = String(s.tgToken || "").trim().slice(0, 120);
  out.tgChat = String(s.tgChat || "").trim().slice(0, 40);
  out.webhookUrl = /^https:\/\//i.test(String(s.webhookUrl || "")) ? String(s.webhookUrl).trim().slice(0, 300) : "";
  out.cfAccountId = /^[0-9a-f]{32}$/i.test(String(s.cfAccountId || "")) ? String(s.cfAccountId) : "";
  out.cfApiToken = String(s.cfApiToken || "").trim().slice(0, 200);
  out.siteOrigin = /^https:\/\/[^/]+$/i.test(String(s.siteOrigin || "")) ? String(s.siteOrigin) : "";
  return out;
}

export async function getSettings(env) {
  const raw = await env.KV.get(K_SET, "json");
  return normalizeSettings(raw || {});
}

export async function saveSettings(env, next) {
  const normalized = normalizeSettings(next);
  await env.KV.put(K_SET, JSON.stringify(normalized));
  return normalized;
}

/** 合并保存：只改传入的字段 */
export async function patchSettings(env, patch) {
  const cur = await getSettings(env);
  return saveSettings(env, { ...cur, ...patch });
}

// ---------- 审计日志（环形缓冲，单 key 存 JSON 数组） ----------
export async function addLog(env, type, msg, level = "info") {
  try {
    const arr = (await env.KV.get(K_LOGS, "json")) || [];
    const list = Array.isArray(arr) ? arr : [];
    list.unshift({ t: new Date().toISOString(), type, level, msg: String(msg).slice(0, 300) });
    if (list.length > MAX_AUDIT_LOGS) list.length = MAX_AUDIT_LOGS;
    await env.KV.put(K_LOGS, JSON.stringify(list));
  } catch {
    /* 日志写入失败不影响主流程 */
  }
}

export async function getLogs(env) {
  const arr = await env.KV.get(K_LOGS, "json");
  return Array.isArray(arr) ? arr : [];
}

// ---------- WARP 设备 ----------
export async function getWarpCached(env) {
  const cached = await env.KV.get(K_WARP, "json");
  if (cached && cached.privateKey) return cached;
  throw new Error("尚未注册 WARP 设备。请到管理页点击「注册 WARP」；订阅拉取不会自动注册。");
}

export async function registerWarpToKv(env, name = "cf-worker") {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1000));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp(name);
    await env.KV.put(K_WARP, JSON.stringify(w));
    await env.KV.delete(K_WARP_CD);
    return w;
  } catch (e) {
    const msg = String(e?.message || e);
    if (/限流|1015|429|冷却/.test(msg)) {
      await env.KV.put(K_WARP_CD, String(Date.now() + 35e3), { expirationTtl: 60 });
    }
    throw e;
  }
}

export async function registerInnerToKv(env) {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1000));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp("cf-worker-inner");
    await env.KV.put(K_WARP_INNER, JSON.stringify(w));
    await env.KV.delete(K_WARP_CD);
    return w;
  } catch (e) {
    const msg = String(e?.message || e);
    if (/限流|1015|429|冷却/.test(msg)) {
      await env.KV.put(K_WARP_CD, String(Date.now() + 35e3), { expirationTtl: 60 });
    }
    throw e;
  }
}

// ---------- 重建订阅 ----------
export async function rebuild(env, { ctx = null, origin = "", trigger = "manual" } = {}) {
  const settings = await getSettings(env);
  const warnings = [];
  if (origin && settings.siteOrigin !== origin) {
    settings.siteOrigin = origin;
  }
  if (settings.mode === "mom" && settings.vgEnabled && !settings.vgToken) {
    settings.vgToken = randHex(16);
  }
  await saveSettings(env, settings);

  try {
    const warp = await getWarpCached(env);
    const warpInner = settings.mode === "mom" ? await env.KV.get(K_WARP_INNER, "json") : null;
    if (settings.mode === "mom" && (!warpInner || !warpInner.privateKey)) {
      warnings.push("尚未注册内层 WARP（MasqueOverMasque 节点已跳过）");
    }

    let opera;
    try {
      opera = await fetchOpera();
      await env.KV.put(K_LANDINGS, JSON.stringify(opera));
    } catch (e) {
      const cached = await env.KV.get(K_LANDINGS, "json");
      if (cached && Array.isArray(cached.landings) && cached.landings.length) {
        opera = cached;
        warnings.push(`Opera 落地刷新失败，已沿用缓存（${new Date(cached.fetchedAt || 0).toISOString().slice(0, 16)}）：${String(e?.message || e)}`);
      } else {
        throw e;
      }
    }

    const sni = resolveSni(settings);
    const transport = resolveTransport(settings);
    const opts = {
      mode: settings.mode,
      ipv6: settings.ipv6,
      prettyNames: settings.prettyNames,
      groupIcons: settings.groupIcons,
      rulesetMode: settings.rulesetMode,
      adblock: settings.adblock,
      ruleSource: settings.ruleSource,
      rulePrefix: settings.rulePrefix,
      customRules: settings.customRules,
      vgEnabled: settings.mode === "mom" && settings.vgEnabled,
      vgUseWarp: settings.vgUseWarp,
      vgResidential: settings.vgResidential,
      vgLimit: settings.vgLimit,
      vgCountries: vgCountriesFromSettings(settings),
      vgToken: settings.vgToken,
      origin: settings.siteOrigin
    };
    const built = buildConfig({ warp, warpInner, opera, sni, transport, opts });
    warnings.push(...built.warnings);

    const now = Date.now();
    const state = {
      version: VERSION,
      mode: settings.mode,
      updatedAt: new Date(now).toISOString(),
      // 不设过期时间：生成一次后长期复用，只有手动刷新或修改设置才会重建
      expiresAt: null,
      stats: built.stats,
      sni,
      transport: {
        network: "quic",
        ccMode: transport.cc,
        outerCc: transport.outerCc || "off",
        bbrProfile: transport.bbrProfile,
        udp: transport.udp,
        mtu: transport.mtu
      },
      warp: { deviceId: warp.deviceId, ipv4: warp.ipv4, ipv6: warp.ipv6, registeredAt: warp.registeredAt },
      hasInner: !!(warpInner && warpInner.privateKey),
      operaCached: warnings.some((w) => w.includes("Opera 落地刷新失败")),
      rulesetMode: settings.rulesetMode,
      warnings,
      trigger
    };
    await env.KV.put(K_CFG, built.yaml);
    await env.KV.put(K_STATE, JSON.stringify(state));
    await env.KV.delete(K_ERR);
    return state;
  } catch (e) {
    const msg = String(e?.message || e);
    await env.KV.put(K_ERR, JSON.stringify({ at: new Date().toISOString(), message: msg, trigger }));
    await addLog(env, "rebuild", `重建失败：${msg}`, "error");
    notifyAsync(env, ctx, settings, "重建失败", `触发方式：${trigger}\n原因：${msg}`);
    throw e;
  }
}

export function isFresh(state) {
  if (!state) return false;
  // 新版本不再给订阅设置过期时间：没有 expiresAt 视为永久有效
  if (!state.expiresAt) return true;
  return Date.parse(state.expiresAt) - SKEW_MS > Date.now();
}

export async function ensureConfig(env, { ctx = null, origin = "" } = {}) {
  const state = await env.KV.get(K_STATE, "json");
  const yaml = await env.KV.get(K_CFG);
  // 已有订阅配置就直接返回：不再按时间过期，也不会在拉取订阅时自动重建
  // （只有首次生成、手动「刷新订阅」、修改设置或恢复备份才会重建）
  if (yaml) {
    // 站点地址变化（换了域名/Pages 域名）时记录，下次重建写入 VPNGate 节点源
    if (origin) {
      const settings = await getSettings(env);
      if (settings.siteOrigin !== origin) {
        settings.siteOrigin = origin;
        await saveSettings(env, settings);
      }
    }
    return yaml;
  }
  const warp = await env.KV.get(K_WARP, "json");
  if (!warp || !warp.privateKey) return null;
  const lock = await env.KV.get(K_LOCK);
  if (lock && Date.now() - Number(lock) < 9e4) {
    return yaml || null;
  }
  await env.KV.put(K_LOCK, String(Date.now()), { expirationTtl: 120 });
  try {
    await rebuild(env, { ctx, origin, trigger: "auto" });
    return await env.KV.get(K_CFG);
  } catch {
    return yaml || null;
  }
}

export function maskSecret(v, keep = 4) {
  const s = String(v || "");
  if (!s) return "";
  if (s.length <= keep * 2) return "*".repeat(s.length);
  return `${s.slice(0, keep)}…${s.slice(-keep)}`;
}