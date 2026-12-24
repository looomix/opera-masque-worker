// KV 数据层：设置、WARP 设备、订阅重建、审计日志
import { VERSION, clampInt, randHex } from "./util.js";
import { DEFAULT_SNI, resolveSni, normalizeSni, SNI_PRESETS } from "./sni.js";
import { registerWarp } from "./warp.js";
import { fetchOpera } from "./opera.js";
import { buildConfig, vgCountriesFromSettings, VG_COUNTRY_KEYS } from "./config.js";
import { notifyAsync } from "./notify.js";
import { normalizePath } from "./auth.js";
import {
  K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR, K_CRED, K_SET, K_CLAIM,
  K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_TOKEN_EXP, RESET_KEYS
} from "./keys.js";

export {
  K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR, K_CRED, K_SET, K_CLAIM,
  K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_TOKEN_EXP, RESET_KEYS
};

export const DEFAULT_SUB = "sub";

export const CC_MODES = ["cubic", "bbr", "bbr3", "reno"];
export const BBR_PROFILES = ["standard", "conservative", "aggressive"];
export const RULESET_MODES = ["full", "lite", "mrs"];
export const RULE_SOURCES = ["github", "jsdelivr", "custom"];
export const MAX_AUDIT_LOGS = 120;
export const LANDINGS_STALE_MS = 7 * 24 * 3600 * 1000;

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

/** 写入 HTTP 头/单行文本前的清理：去掉控制字符（CR/LF 会导致 Response 头非法而抛错）并压缩空白 */
export function cleanHeaderText(v, max = 40) {
  return String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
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
  out.profileName = cleanHeaderText(s.profileName, 40) || DEFAULT_SETTINGS.profileName;
  out.updateInterval = clampInt(s.updateInterval, 1, 168, 4);
  out.quotaGB = clampInt(s.quotaGB, 0, 100000, 0);
  const expRaw = String(s.expireDate || "");
  const expDate = /^\d{4}-\d{2}-\d{2}$/.test(expRaw) ? new Date(`${expRaw}T00:00:00Z`) : null;
  // 回写校验，拒绝 2026-02-31 这类会被 Date 自动进位的“假日期”
  out.expireDate = expDate && !Number.isNaN(expDate.getTime()) && expDate.toISOString().slice(0, 10) === expRaw ? expRaw : "";
  out.tgToken = cleanHeaderText(s.tgToken, 120);
  out.tgChat = cleanHeaderText(s.tgChat, 40);
  out.webhookUrl = /^https:\/\/[^\s]+$/i.test(String(s.webhookUrl || "")) ? cleanHeaderText(s.webhookUrl, 300) : "";
  out.cfAccountId = /^[0-9a-f]{32}$/i.test(String(s.cfAccountId || "")) ? String(s.cfAccountId) : "";
  out.cfApiToken = cleanHeaderText(s.cfApiToken, 200);
  out.siteOrigin = /^https:\/\/[^/\s]+$/i.test(String(s.siteOrigin || "")) ? String(s.siteOrigin) : "";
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
// 同一条日志短时间重复出现（例如连续登录成功/重复点击）时合并写入，减少 KV 读改写
const logDedupe = new Map();
const LOG_DEDUPE_MS = 5000;

export async function addLog(env, type, msg, level = "info") {
  try {
    const key = `${type}|${level}|${msg}`;
    const now = Date.now();
    const last = logDedupe.get(key) || 0;
    if (now - last < LOG_DEDUPE_MS) return;
    logDedupe.set(key, now);
    if (logDedupe.size > 300) logDedupe.clear();
    const arr = (await env.KV.get(K_LOGS, "json")) || [];
    const list = Array.isArray(arr) ? arr : [];
    list.unshift({ t: new Date(now).toISOString(), type, level, msg: String(msg).slice(0, 300) });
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

async function registerDeviceToKv(env, key, name) {
  const cool = await env.KV.get(K_WARP_CD);
  if (cool) {
    const left = Math.max(0, Math.ceil((Number(cool) - Date.now()) / 1000));
    if (left > 0) throw new Error(`WARP 注册冷却中，请 ${left} 秒后再试`);
  }
  try {
    const w = await registerWarp(name);
    // 只有新设备注册成功后才覆盖旧设备；失败时旧设备保持可用
    await env.KV.put(key, JSON.stringify(w));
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

export function registerWarpToKv(env, name = "cf-worker") {
  return registerDeviceToKv(env, K_WARP, name);
}

export function registerInnerToKv(env) {
  return registerDeviceToKv(env, K_WARP_INNER, "cf-worker-inner");
}

// ---------- 重建订阅 ----------
/**
 * @param {{ctx?:any, origin?:string, trigger?:string, refreshOpera?:boolean}} opts
 * refreshOpera 默认仅在手动刷新（trigger === "manual"）时重新注册 Opera 账号并抓落地；
 * 其他设置变更优先复用缓存落地，避免每次改设置都消耗 Opera 注册与 3–6 秒外部请求。
 */
export async function rebuild(env, { ctx = null, origin = "", trigger = "manual", refreshOpera = trigger === "manual" } = {}) {
  const settings = await getSettings(env);
  const warnings = [];
  let dirty = false;
  if (origin && settings.siteOrigin !== origin) {
    settings.siteOrigin = origin;
    dirty = true;
  }
  if (settings.mode === "mom" && settings.vgEnabled && !settings.vgToken) {
    settings.vgToken = randHex(16);
    dirty = true;
  }
  if (dirty) await saveSettings(env, settings);

  try {
    const warp = await getWarpCached(env);
    const warpInner = settings.mode === "mom" ? await env.KV.get(K_WARP_INNER, "json") : null;
    if (settings.mode === "mom" && (!warpInner || !warpInner.privateKey)) {
      warnings.push("尚未注册内层 WARP（MasqueOverMasque 节点已跳过）");
    }

    const cachedRaw = await env.KV.get(K_LANDINGS, "json");
    const cachedOk = !!(cachedRaw && Array.isArray(cachedRaw.landings) && cachedRaw.landings.length);
    let opera;
    let operaCached = false;
    let operaRefreshFailed = false;
    if (!refreshOpera && cachedOk) {
      opera = cachedRaw;
      operaCached = true;
    } else {
      try {
        opera = await fetchOpera();
        await env.KV.put(K_LANDINGS, JSON.stringify(opera));
        if (Array.isArray(opera.warnings) && opera.warnings.length) warnings.push(...opera.warnings);
      } catch (e) {
        if (cachedOk) {
          opera = cachedRaw;
          operaCached = true;
          operaRefreshFailed = true;
          warnings.push(`Opera 落地刷新失败，已沿用缓存（${new Date(cachedRaw.fetchedAt || 0).toISOString().slice(0, 16)}）：${String(e?.message || e)}`);
        } else {
          throw e;
        }
      }
    }

    if (operaCached && !operaRefreshFailed) {
      const fetchedMs = Date.parse(opera.fetchedAt || "");
      if (Number.isFinite(fetchedMs) && Date.now() - fetchedMs > LANDINGS_STALE_MS) {
        warnings.push(`Opera 落地缓存已超过 7 天（抓取于 ${new Date(fetchedMs).toISOString().slice(0, 16)}），建议点「刷新订阅」更新`);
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
      siteOrigin: settings.siteOrigin,
      stats: built.stats,
      configSize: new TextEncoder().encode(built.yaml).length,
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
      operaCached,
      operaRefreshFailed,
      landingsFetchedAt: opera.fetchedAt || null,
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

async function rebuildWithLock(env, { ctx = null, origin = "", trigger = "auto" } = {}) {
  const lock = await env.KV.get(K_LOCK);
  if (lock && Date.now() - Number(lock) < 9e4) return null;
  await env.KV.put(K_LOCK, String(Date.now()), { expirationTtl: 120 });
  try {
    await rebuild(env, { ctx, origin, trigger, refreshOpera: false });
    return await env.KV.get(K_CFG);
  } catch {
    return null;
  } finally {
    // 重建结束即释放锁，失败后可立即重试（成功时因已有 yaml 也不会再走到这里）
    await env.KV.delete(K_LOCK).catch(() => {});
  }
}

export async function ensureConfig(env, { ctx = null, origin = "" } = {}) {
  const [state, yaml] = await Promise.all([env.KV.get(K_STATE, "json"), env.KV.get(K_CFG)]);
  // 已有订阅配置就直接返回：不再按时间过期，也不会在拉取订阅时自动重建
  // （只有首次生成、手动「刷新订阅」、修改设置、恢复备份或站点域名变更才会重建）
  if (yaml) {
    // 站点地址变化（换域名/Pages 域名）或缺少元信息时自动重建一次，修正 VPNGate 节点源的绝对地址
    if (origin && (!state || state.siteOrigin !== origin)) {
      const rebuilt = await rebuildWithLock(env, { ctx, origin, trigger: "origin" });
      if (rebuilt) return rebuilt;
    }
    return yaml;
  }
  const warp = await env.KV.get(K_WARP, "json");
  if (!warp || !warp.privateKey) return null;
  const rebuilt = await rebuildWithLock(env, { ctx, origin, trigger: "auto" });
  return rebuilt || (await env.KV.get(K_CFG));
}