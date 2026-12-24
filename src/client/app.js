/* eslint-disable no-undef */
(function () {
  "use strict";
  var boot = window.__BOOT__ || {};
  var body = document.body;
  var mode = body.getAttribute("data-mode") || "app";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function svg(p, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + p + "</svg>";
  }
  var I = {
    overview: svg('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    sub: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    routing: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h10M18 18h2"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    logs: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
    refresh: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/>'),
    moon: svg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
    logout: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    qr: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M20 17v.01M17 20v.01"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    trash: svg('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
    alert: svg('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>'),
    nodes: svg('<circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="19" r="2.4"/><circle cx="19" cy="19" r="2.4"/><path d="M12 7.4 6.4 16.8M12 7.4l5.6 9.4M7.4 19h9.2"/>'),
    layers: svg('<path d="m12 2 10 6-10 6L2 8l10-6z"/><path d="m2 14 10 6 10-6"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    gauge: svg('<path d="M12 14 17 8"/><path d="M3.5 18a9.5 9.5 0 1 1 17 0"/>')
  };

  // ---------- 基础工具 ----------
  function toast(msg, kind) {
    var box = $("#toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; document.body.appendChild(box); }
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = "0"; el.style.transition = "opacity .25s"; }, 2600);
    setTimeout(function () { el.remove(); }, 3000);
  }

  function confirmDlg(opts) {
    return new Promise(function (resolve) {
      var d = $("#dlg");
      if (!d) { resolve(window.confirm(opts.message || opts.title)); return; }
      $("#dlgT").textContent = opts.title || "确认操作";
      $("#dlgM").textContent = opts.message || "";
      var ok = $("#dlgOk"), cancel = $("#dlgCancel");
      ok.textContent = opts.okText || "确定";
      ok.className = "btn " + (opts.danger ? "danger" : "primary");
      function done(v) {
        d.close();
        ok.onclick = null; cancel.onclick = null; d.oncancel = null;
        resolve(v);
      }
      ok.onclick = function () { done(true); };
      cancel.onclick = function () { done(false); };
      d.oncancel = function (e) { e.preventDefault(); done(false); };
      d.showModal();
    });
  }

  async function api(path, opts) {
    var r = await fetch(path, opts || {});
    var j = await r.json().catch(function () { return { ok: false, error: "HTTP " + r.status }; });
    if (r.status === 401 && path !== "/login" && path !== "/gate" && path !== "/api/setup" && path !== "/api/password") {
      location.href = "/";
      throw new Error("登录已失效，请重新登录");
    }
    if (!r.ok || j.ok === false) throw new Error(j.error || ("HTTP " + r.status));
    return j;
  }
  function post(path, data) {
    return api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data || {}) });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); resolve(); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  function fmtTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d)) return "—";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function fmtFull(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d)) return "—";
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function rel(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "—";
    var s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return "刚刚";
    if (s < 3600) return Math.floor(s / 60) + " 分钟前";
    if (s < 86400) return Math.floor(s / 3600) + " 小时前";
    return Math.floor(s / 86400) + " 天前";
  }
  function until(iso) {
    var t = Date.parse(iso || "");
    if (!t) return "—";
    var s = Math.floor((t - Date.now()) / 1000);
    if (s <= 0) return "已到期";
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return (h ? h + "h " : "") + m + "m";
  }

  // ---------- 登录 / 初始化页 ----------
  function initAuth() {
    var f = $("#authForm");
    if (!f) return;
    var msg = $("#authMsg");
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      msg.textContent = "";
      var pw = f.password.value;
      var pw2 = f.password2 ? f.password2.value : null;
      if (mode === "setup" && pw !== pw2) { msg.textContent = "两次输入的密码不一致"; return; }
      if (!pw) { msg.textContent = mode === "gate" ? "请输入访问密码" : "请输入密码"; return; }
      if (mode === "setup" && pw.length < 8) { msg.textContent = "密码至少 8 位"; return; }
      var btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        if (mode === "setup") await post("/api/setup", { password: pw, setupToken: f.setupToken ? f.setupToken.value : "" });
        else if (mode === "gate") await post("/gate", { password: pw });
        else await post("/login", { password: pw });
        location.href = "/";
      } catch (err) {
        msg.textContent = err.message || "操作失败";
        btn.disabled = false;
      }
    });
  }

  // ---------- 应用 ----------
  var S = { d: boot, ui: { fmt: "clash", qr: false, diag: null, usage: null, newToken: null } };
  var PAGES = ["overview", "sub", "routing", "settings", "logs"];
  var FORMATS = {
    clash: { t: "Clash YAML", d: "mihomo Alpha 完整配置（含 MoM / VPNGate / 规则）", file: "opera-masque.yaml" },
    shadowrocket: { t: "Shadowrocket", d: "masque:// 链接列表（仅外层 WARP 直连）", file: "opera-masque-shadowrocket.txt" },
    usque: { t: "usque JSON", d: "usque 客户端配置（仅外层 WARP 直连）", file: "usque-config.json" }
  };
  var RULESET_LABEL = { full: "完整", lite: "精简", mrs: "MRS" };

  function page() {
    var h = (location.hash || "#/overview").replace(/^#\/?/, "");
    return PAGES.indexOf(h) >= 0 ? h : "overview";
  }

  function themeToggle() {
    var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    try { localStorage.setItem("om-theme", cur); } catch (e) {}
  }

  async function reload() {
    var j = await api("/api/overview");
    S.d = j;
  }

  async function refresh() {
    await post("/api/actions/refresh", {});
    await reload();
    toast("订阅已重建", "ok");
  }

  async function withBtn(el, fn) {
    if (el) { el.disabled = true; el.classList.add("busy"); }
    try { return await fn(); }
    finally { if (el) { el.disabled = false; el.classList.remove("busy"); } }
  }

  // ---- 通用片段 ----
  function switchRow(title, desc, name, checked) {
    return '<div class="row"><div><div class="row-t">' + esc(title) + '</div><div class="row-d">' + esc(desc) + '</div></div>' +
      '<div class="row-r"><input class="switch" type="checkbox" name="' + name + '"' + (checked ? " checked" : "") + "></div></div>";
  }
  function segGroup(name, current, options) {
    return '<div class="seg" data-seg="' + name + '">' + options.map(function (o) {
      return '<button type="button" data-a="seg" data-seg="' + name + '" data-v="' + esc(o[0]) + '" class="' + (o[0] === current ? "on" : "") + '">' + esc(o[1]) + "</button>";
    }).join("") + '</div><input type="hidden" name="' + name + '" value="' + esc(current) + '">';
  }
  function logList(logs) {
    if (!logs || !logs.length) return '<div class="hint">暂无记录</div>';
    return logs.map(function (l) {
      var kind = l.level === "error" ? "err" : l.level === "warn" ? "warn" : "";
      return '<div class="log"><time>' + esc(fmtTime(l.t)) + '</time><span class="badge ' + kind + '">' + esc(l.type) + '</span><span class="msg">' + esc(l.msg) + "</span></div>";
    }).join("");
  }
  function statusPill() {
    var d = S.d;
    if (!d.warp) return { k: "warn", t: "待初始化" };
    if (d.lastError) return { k: "err", t: "最近重建失败" };
    if (!d.state) return { k: "warn", t: "尚未生成订阅" };
    if (d.state.expiresAt && Date.parse(d.state.expiresAt) < Date.now()) return { k: "warn", t: "订阅待刷新" };
    return { k: "ok", t: "运行正常" };
  }

  // ---- 页面：概览 ----
  function renderOverview() {
    var d = S.d, st = d.state, stt = d.settings, s = statusPill();
    var html = '<div class="page-head"><div><h1>概览</h1><div class="sub">Opera over WARP · v' + esc(d.version) + '</div></div>' +
      '<div class="head-r"><span class="pill ' + s.k + '"><i></i>' + s.t + '</span>' +
      '<button class="btn sm" data-a="refresh">' + I.refresh + "刷新订阅</button></div></div>";

    if (!d.warp) {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">三步完成初始化</div><div class="card-d">完成下面的步骤后即可导入订阅，全程约 1 分钟。</div></div></div>' +
        '<div class="wizard">' +
        '<div class="wz"><div class="wz-n">1</div><div class="wz-b"><div class="wz-t">注册外层 WARP 设备</div><div class="wz-d">调用 Cloudflare 客户端接口注册并生成 MASQUE 密钥；有 35 秒冷却，请勿连点。</div></div><div class="row-r"><button class="btn primary sm" data-a="register">注册 WARP</button></div></div>' +
        '<div class="wz"><div class="wz-n">2</div><div class="wz-b"><div class="wz-t">生成订阅</div><div class="wz-d">注册 Opera 落地并生成 Clash 配置（约 3–6 秒）。</div></div><div class="row-r"><button class="btn sm" data-a="refresh" disabled>等待上一步</button></div></div>' +
        '<div class="wz"><div class="wz-n">3</div><div class="wz-b"><div class="wz-t">复制订阅链接并导入 mihomo Alpha</div><div class="wz-d">订阅链接在初始化完成后出现在本页。</div></div></div>' +
        '</div></div>';
    }
    if (d.lastError) {
      html += '<div class="card alert"><div class="alert-line">' + I.alert + '<div><b>最近一次重建失败</b>（' + esc(fmtFull(d.lastError.at)) + '，' + esc(d.lastError.trigger || "manual") + '）<div style="margin-top:2px">' + esc(d.lastError.message) + '</div></div></div></div>';
    }
    var warnList = [];
    if (st && st.warnings && st.warnings.length) warnList = warnList.concat(st.warnings);
    if (st && st.landingsFetchedAt) {
      var lAge = Date.now() - Date.parse(st.landingsFetchedAt);
      if (lAge > 7 * 86400000 && warnList.join(" ").indexOf("超过 7 天") < 0) {
        warnList.push("Opera 落地缓存抓取于 " + fmtFull(st.landingsFetchedAt) + "，已超过 7 天，建议点「刷新订阅」更新");
      }
    }
    if (warnList.length) {
      html += '<div class="card alert"><div class="alert-line">' + I.alert + '<div><b>重建提示</b><div style="margin-top:2px">' +
        warnList.map(function (w) { return "<div>" + esc(w) + "</div>"; }).join("") + "</div></div></div></div>";
    }

    var combos = st ? st.stats.combos : null;
    var momN = st ? st.stats.momEntries : null;
    var modeName = stt.mode === "mom" ? "MoM 全家桶" : "基础 MASQUE";
    var modeSub = stt.mode === "mom" ? ("VPNGate " + (st && st.stats.vgEnabled ? "开" : "关") + " · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode)) : ("仅外层 MASQUE · 规则 " + (RULESET_LABEL[stt.rulesetMode] || stt.rulesetMode));
    html += '<div class="grid stats">' +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.nodes + '</span>订阅节点</div><div class="v">' + (st ? combos : "—") + '</div><div class="s">' + (st ? st.stats.entries + " 接入点 × " + st.stats.landings + " 落地" : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.layers + '</span>MasqueOverMasque</div><div class="v">' + (stt.mode === "mom" ? (st ? momN : "—") : "关闭") + '</div><div class="s">' + (stt.mode === "mom" ? (d.warpInner ? "内层已注册" : "未注册内层") : "基础模式") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.clock + '</span>订阅有效期</div><div class="v">' + (st ? (st.expiresAt ? until(st.expiresAt) : "长期有效") : "—") + '</div><div class="s">' + (st ? "首次生成 " + rel(st.updatedAt) : "尚未生成") + "</div></div>" +
      '<div class="stat"><div class="k"><span class="stat-ico">' + I.gauge + '</span>运行模式</div><div class="v" style="font-size:20px;margin-top:9px">' + esc(modeName) + '</div><div class="s">' + esc(modeSub) + "</div></div>" +
      "</div>";

    if (d.warp && d.links) {
      html += '<div class="card link-card"><div class="card-h"><div><div class="card-t">订阅链接</div><div class="card-d">导入 mihomo Alpha（需支持 masque 与 dialer-proxy）。完整格式与二维码在「订阅」页。</div></div><button class="btn sm" data-a="qr">' + I.qr + '二维码</button></div>' +
        '<div class="linkbox"><input class="input" id="subLink" readonly value="' + esc(d.links.clash) + '">' +
        '<button class="btn primary" data-a="copy" data-v="clash">' + I.copy + '复制</button>' +
        '<button class="btn" data-a="dl" data-v="clash">' + I.download + '下载</button></div>' +
        (S.ui.qr ? '<div class="qr">' + QR.svg(d.links.clash, { border: 4 }) + '<div class="hint">使用客户端扫码导入 · 本地生成，不经过第三方</div></div>' : "") +
        "</div>";
    }

    html += '<div class="cols"><div>' +
      '<div class="card"><div class="card-h"><div><div class="card-t">快捷操作</div><div class="card-d">按需手动触发，不会自动定时重建；只在首次生成、修改设置或点下面按钮时才调用外部接口并写入 KV。</div></div></div>' +
      '<div class="row"><div><div class="row-t">刷新 Opera 凭据并重建订阅</div><div class="row-d">重新注册 Opera 临时账号、抓取亚洲 / 欧洲 / 美洲落地并生成配置。约 3–6 秒。</div></div><div class="row-r"><button class="btn sm" data-a="refresh">' + I.refresh + '刷新</button></div></div>' +
      '<div class="row"><div><div class="row-t">' + (d.warp ? "更换外层 WARP 设备" : "注册外层 WARP 设备") + '</div><div class="row-d">重新调用 Cloudflare 客户端接口注册 MASQUE 设备，会有 35 秒冷却；推送过多可能触发 1015 限流。</div></div><div class="row-r"><button class="btn sm" data-a="register">' + (d.warp ? "更换" : "注册") + "</button></div></div>" +
      (stt.mode === "mom" ? '<div class="row"><div><div class="row-t">' + (d.warpInner ? "更换内层 WARP 设备" : "注册内层 WARP 设备") + '</div><div class="row-d">MasqueOverMasque 的第二层隧道：本机 → WARP 直连 → 内层 MASQUE → 目标。未注册时自动跳过 MoM 节点。</div></div><div class="row-r"><button class="btn sm" data-a="registerInner">' + (d.warpInner ? "更换内层" : "注册内层") + "</button></div></div>" : "") +
      '<div class="row"><div><div class="row-t">重注册外层 WARP（危险）</div><div class="row-d">清空当前外层设备并重新注册，旧节点立即失效。仅在外层节点全部不可用时使用。</div></div><div class="row-r"><button class="btn sm danger" data-a="resetWarp">重注册</button></div></div>' +
      "</div></div>";

    html += '<div><div class="card"><div class="card-h"><div><div class="card-t">最近记录</div><div class="card-d">最新的重建、注册与安全事件</div></div><a class="btn ghost sm" href="#/logs">全部</a></div>' + logList((d.logs || []).slice(0, 5)) + "</div></div></div>";
    return html;
  }

  // ---- 页面：订阅 ----
  function renderSub() {
    var d = S.d, stt = d.settings, f = S.ui.fmt;
    var link = d.links ? d.links[f] : "";
    var html = '<div class="page-head"><div><h1>订阅</h1><div class="sub">订阅链接、二维码与访问令牌</div></div></div>';

    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅链接</div><div class="card-d">' + esc(FORMATS[f].d) + '。链接里的 Token 等同于密码，请勿公开分享。</div></div>' +
      '<div class="seg hide-m">' + Object.keys(FORMATS).map(function (k) {
        return '<button type="button" data-a="fmt" data-v="' + k + '" class="' + (k === f ? "on" : "") + '">' + esc(FORMATS[k].t) + "</button>";
      }).join("") + "</div></div>" +
      '<div class="linkbox"><input class="input" id="subLink" readonly value="' + esc(link) + '">' +
      '<button class="btn primary" data-a="copy" data-v="' + f + '">' + I.copy + '复制</button>' +
      '<button class="btn" data-a="dl" data-v="' + f + '">' + I.download + '下载</button>' +
      '<button class="btn" data-a="qr">' + I.qr + '二维码</button>' +
      (f === "clash" ? '<button class="btn" data-a="copyImport">' + I.copy + '复制导入命令</button>' : "") + '</div>' +
      '<div class="seg" style="margin-top:12px;display:none" id="fmtMobile">' + Object.keys(FORMATS).map(function (k) {
        return '<button type="button" data-a="fmt" data-v="' + k + '" class="' + (k === f ? "on" : "") + '">' + esc(FORMATS[k].t) + "</button>";
      }).join("") + "</div>" +
      (S.ui.qr && link ? '<div class="qr">' + QR.svg(link, { border: 4 }) + '<div class="hint">使用客户端扫码导入 · 本地生成，不经过第三方</div></div>' : "") +
      "</div>";

    // Token 管理
    var toks = d.tokens || [];
    html += '<div class="card"><div class="card-h"><div><div class="card-t">附加 Token</div><div class="card-d">主令牌随密码生成，改密码后失效；附加 Token 可单独吊销、可设有效期，适合分配给不同设备。</div></div></div>';
    if (S.ui.newToken) {
      html += '<div class="card" style="margin:0 0 14px;background:var(--ok-soft);border-color:transparent;box-shadow:none"><div class="card-t" style="font-size:13px">已创建：' + esc(S.ui.newToken.name) + '</div>' +
        '<div class="linkbox" style="margin-top:8px"><input class="input" id="newTokInput" readonly value="' + esc(S.ui.newToken.link) + '"><button class="btn primary sm" data-a="copyNewToken">' + I.copy + '复制</button></div>' +
        '<div class="hint" style="margin-top:6px">只显示这一次，关闭后无法再次查看。</div></div>';
    }
    html += '<div class="list-item"><div><div class="li-t">主令牌 <span class="badge">默认</span></div><div class="li-d">随密码创建 · ' + (stt.tokenNeverExpire ? "永不过期" : "有效期 7 天，到期后自动轮换新链接") + " · 用于当前登录与订阅链接</div></div></div>";
    toks.forEach(function (t) {
      html += '<div class="list-item"><div><div class="li-t">' + esc(t.name) + '</div><div class="li-d">创建 ' + esc(fmtFull(t.createdAt)) + " · " + (t.expiresAt ? "到期 " + esc(fmtFull(t.expiresAt)) : "永不过期") + " · " + (t.lastUsedAt ? "最近使用 " + esc(rel(t.lastUsedAt)) : "尚未使用") + (t.note ? " · " + esc(t.note) : "") + '</div></div>' +
        '<div class="row-r"><button class="btn sm danger" data-a="revokeToken" data-id="' + esc(t.id) + '" data-name="' + esc(t.name) + '">吊销</button></div></div>';
    });
    html += '<form data-form="token" class="form-grid" style="margin-top:16px">' +
      '<div class="field"><label for="tokName">名称</label><input class="input" id="tokName" name="name" maxlength="40" placeholder="例如：书房电脑"></div>' +
      '<div class="field"><label for="tokDays">有效期（天，留空为永久）</label><input class="input" id="tokDays" name="days" type="number" min="1" max="3650" placeholder="永不过期"></div>' +
      '<div class="field full"><label for="tokNote">备注（可选）</label><input class="input" id="tokNote" name="note" maxlength="120" placeholder="例如：放在书房路由器上"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">' + I.plus + "创建 Token</button></div></form></div>";

    // 订阅路径
    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅路径</div><div class="card-d">当前：<code class="mono">/' + esc(stt.subPath) + '</code>。修改后旧链接立即失效（Token 不变）。</div></div></div>' +
      '<form data-form="sub" class="linkbox"><input class="input mono" name="subPath" value="' + esc(stt.subPath) + '" maxlength="64" pattern="[A-Za-z0-9_\-]{1,64}" required>' +
      '<button class="btn" type="submit">保存</button></form></div>';
    // 订阅信息（subscription-userinfo 响应头）
    html += '<div class="card"><div class="card-h"><div><div class="card-t">订阅信息</div><div class="card-d">可选：写入 Clash 兼容的 <code class="mono">subscription-userinfo</code> 响应头（客户端显示流量与到期时间）。</div></div></div>' +
      '<form data-form="subinfo" class="form-grid">' +
      '<div class="field"><label for="quotaGB">总流量（GB，0 为不显示）</label><input class="input" id="quotaGB" name="quotaGB" type="number" min="0" max="100000" value="' + esc(stt.quotaGB) + '"></div>' +
      '<div class="field"><label for="expireDate">到期日期</label><input class="input" id="expireDate" name="expireDate" type="date" value="' + esc(stt.expireDate || "") + '"></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存订阅信息</button></div></form></div>';
    return html;
  }

  // ---- 页面：路由 ----
  function renderRouting() {
    var d = S.d, stt = d.settings, st = d.state;
    var html = '<div class="page-head"><div><h1>路由</h1><div class="sub">SNI、传输、运行模式与分流规则</div></div></div>';

    // SNI
    var groups = [];
    var byGroup = {};
    (d.sniPresets || []).forEach(function (p) {
      if (!byGroup[p.group]) { byGroup[p.group] = []; groups.push(p.group); }
      byGroup[p.group].push(p);
    });
    html += '<div class="cols"><div><div class="card"><div class="card-h"><div><div class="card-t">MASQUE SNI</div><div class="card-d">当前生效：<code class="mono">' + esc(st ? st.sni : "—") + '</code>。更改后立即重建订阅。</div></div></div>' +
      '<form data-form="sni">' +
      '<div class="field"><label for="sniPreset">预设域名</label><select class="input" id="sniPreset" name="sniPreset">' +
      groups.map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + byGroup[g].map(function (p) {
          return '<option value="' + esc(p.value) + '"' + (stt.sniPreset === p.value ? " selected" : "") + ">" + esc(p.label) + "</option>";
        }).join("") + "</optgroup>";
      }).join("") + "</select>" +
      '<div class="hint">预设都是 Cloudflare 侧可达的大站域名，用于伪装 MASQUE 握手的 SNI。</div></div>' +
      '<div class="field" style="margin-top:14px"><label for="sniCustom">自定义 SNI</label><input class="input mono" id="sniCustom" name="sniCustom" value="' + esc(stt.sniCustom) + '" placeholder="example.com（仅在选择「自定义」时生效）" maxlength="253"></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存 SNI</button></div></form></div></div>';

    // 模式
    html += '<div><div class="card"><div class="card-h"><div><div class="card-t">运行模式</div><div class="card-d">切换后立即重建订阅。基础模式更轻、节点少；全家桶包含 MasqueOverMasque 与 VPNGate 家宽节点源。</div></div></div>' +
      '<div class="row"><div><div class="row-t">当前模式</div><div class="row-d">MoM 全家桶：节点更多但需要 mihomo Alpha 与内层 WARP；基础 MASQUE：只保留 4×7 + 官方域名接入点。</div></div>' +
      '<div class="row-r">' + segGroup("mode", stt.mode, [["mom", "MoM 全家桶"], ["warp", "基础 MASQUE"]]) + "</div></div></div></div></div>";

    // 传输与拥塞
    html += '<div class="card"><div class="card-h"><div><div class="card-t">传输与拥塞控制</div><div class="card-d">CC 只影响内层 QUIC/H3；外层 MASQUE 可选 BBR。修改后重建订阅。</div></div></div>' +
      '<form data-form="transport">' +
      '<div class="row"><div><div class="row-t">内层拥塞控制</div><div class="row-d">默认 BBRv3 在抗丢包与吞吐上更均衡；cubic 更省 CPU。</div></div><div class="row-r">' + segGroup("ccMode", stt.ccMode, [["bbr3", "BBRv3"], ["bbr", "BBR"], ["cubic", "Cubic"], ["reno", "Reno"]]) + "</div></div>" +
      '<div class="row"><div><div class="row-t">外层拥塞控制</div><div class="row-d">外层 BBR 仅在内核支持时生效，默认开启。</div></div><div class="row-r">' + segGroup("outerCc", stt.outerCc, [["bbr", "BBR"], ["", "关闭"]]) + "</div></div>" +
      '<div class="row"><div><div class="row-t">BBR Profile</div><div class="row-d">外层为 BBR 时的档位。</div></div><div class="row-r">' + segGroup("bbrProfile", stt.bbrProfile, [["standard", "Standard"], ["conservative", "Conservative"], ["aggressive", "Aggressive"]]) + "</div></div>" +
      switchRow("IPv6 传输", "在订阅里加入 IPv6 接入点并开启 ipv6；纯 IPv4 网络关闭可减少一半无效节点。", "ipv6", stt.ipv6) +
      switchRow("UDP 转发", "为 masque 节点写入 udp 字段；关闭后 QUIC 流量走 TCP 兜底。", "udp", stt.udp) +
      '<div class="row"><div><div class="row-t">MTU</div><div class="row-d">1200–1500，默认 1280。链路异常时优先尝试 1280。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="mtu" min="1200" max="1500" value="' + esc(stt.mtu) + '"></div></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存传输设置</button></div></form></div>';

    // 分流规则
    html += '<div class="card"><div class="card-h"><div><div class="card-t">分流与规则集</div><div class="card-d">完整档 = 原项目 27 个规则集；精简档保留常用 18 个；MRS 档改用 MetaCubeX 官方二进制规则集，加载更快。</div></div></div>' +
      '<form data-form="routing">' +
      '<div class="row"><div><div class="row-t">规则集档位</div><div class="row-d">MRS 仅支持 domain 规则集，其余走 GeoIP / 内联规则。</div></div><div class="row-r">' + segGroup("rulesetMode", stt.rulesetMode, [["full", "完整"], ["lite", "精简"], ["mrs", "MRS"]]) + "</div></div>" +
      switchRow("广告拦截", "关闭后移除 Anti-AD、BanProgramAD、adobe、IDM 等净化规则集。", "adblock", stt.adblock) +
      '<div class="row"><div><div class="row-t">规则源</div><div class="row-d">GitHub 直连不稳时可切到 jsDelivr，或填自己的反代前缀。</div></div><div class="row-r">' + segGroup("ruleSource", stt.ruleSource, [["github", "GitHub"], ["jsdelivr", "jsDelivr"], ["custom", "自定义"]]) + "</div></div>" +
      '<div class="field" style="margin-top:10px"><label for="rulePrefix">自定义规则源前缀</label><input class="input mono" id="rulePrefix" name="rulePrefix" value="' + esc(stt.rulePrefix) + '" placeholder="https://your-mirror.example.com/（规则源选「自定义」时生效）"></div>' +
      '<div class="field" style="margin-top:14px"><label for="customRules">自定义规则</label><textarea class="input mono" id="customRules" name="customRules" rows="4" placeholder="每行一条，例如：&#10;DOMAIN-SUFFIX,example.com,🚀 节点选择&#10;IP-CIDR,1.2.3.0/24,DIRECT,no-resolve">' + esc(stt.customRules) + '</textarea><div class="hint">策略名只接受已有策略组、DIRECT 或 REJECT；非法行会被忽略并在重建结果里提示。</div></div>' +
      '<div style="margin-top:14px">' +
      switchRow("节点友好命名", "组合节点加地区 Emoji（🌏 亚洲1@…），便于在客户端里区分线路。", "prettyNames", stt.prettyNames) +
      '<div class="row"><div><div class="row-t">策略组图标</div><div class="row-d">使用 Qure 图标库（jsDelivr），客户端需联网加载图标。</div></div><div class="row-r"><input class="switch" type="checkbox" name="groupIcons"' + (stt.groupIcons ? " checked" : "") + "></div></div>" +
      '<div class="row"><div><div class="row-t">客户端自动更新间隔（小时）</div><div class="row-d">仅写入 profile-update-interval 响应头；客户端到点只会重新拉取已生成的缓存（只读），不会触发重建或写入 KV。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="updateInterval" min="1" max="168" value="' + esc(stt.updateInterval) + '"></div></div>' +
      '<div class="row"><div><div class="row-t">订阅名称</div><div class="row-d">显示在客户端配置列表与 profile-title 响应头。</div></div><div class="row-r"><input class="input" style="width:200px" name="profileName" maxlength="40" value="' + esc(stt.profileName) + '"></div></div>' +
      "</div>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存分流设置</button></div></form></div>';

    // VPNGate
    if (stt.mode === "mom") {
      html += '<div class="card"><div class="card-h"><div><div class="card-t">VPNGate 家宽节点源</div><div class="card-d">订阅里的 proxy-provider 会带内部 Token 请求 <code class="mono">/api/vpngate</code>，原始 CSV 与结果均缓存 5 分钟。limit 为「每个国家」的节点上限。</div></div>' +
        '<button class="btn sm" type="button" data-a="rotateVgToken">轮换内部 Token</button></div>' +
        '<form data-form="vpngate">' +
        switchRow("启用 VPNGate 家宽分组", "关闭后订阅中不再包含 🏠 VPNGate家宽 与 proxy-provider。", "vgEnabled", stt.vgEnabled) +
        switchRow("通过 WARP 直连拉取 / 拨号", "开启后 provider 的 proxy / dialer-proxy 指向 WARP直连，避免直连 OpenVPN 暴露本机 IP。", "vgUseWarp", stt.vgUseWarp) +
        switchRow("仅住宅 / 家宽节点", "过滤掉机房特征的 HostName 与 219.100.37.* 段。", "vgResidential", stt.vgResidential) +
        '<div class="row"><div><div class="row-t">每国家节点上限</div><div class="row-d">1–30，默认 15。</div></div><div class="row-r"><input class="input" style="width:96px" type="number" name="vgLimit" min="1" max="30" value="' + esc(stt.vgLimit) + '"></div></div>' +
        '<div class="row" style="flex-direction:column;align-items:stretch"><div class="row-t" style="margin-bottom:8px">国家 / 地区</div><div class="chips">' +
        (d.vgCountries || []).map(function (c) {
          return '<label class="chip' + (stt["vg" + c[0]] ? " on" : "") + '"><input type="checkbox" name="vg' + c[0] + '"' + (stt["vg" + c[0]] ? " checked" : "") + ">" + esc(c[1]) + " " + esc(c[0]) + "</label>";
        }).join("") + "</div></div>" +
        '<div class="btn-row" style="margin-top:14px"><button class="btn" type="submit">保存 VPNGate 设置</button></div></form></div>';
    }
    return html;
  }

  // ---- 页面：设置 ----
  function renderSettings() {
    var d = S.d, stt = d.settings;
    var html = '<div class="page-head"><div><h1>设置</h1><div class="sub">安全、诊断、通知、用量与备份</div></div></div>';

    // 安全
    html += '<div class="card"><div class="card-h"><div><div class="card-t">安全</div><div class="card-d">修改密码会让所有订阅 Token 立即失效，并需要重新登录。</div></div></div>' +
      '<div class="row"><div><div class="row-t">主令牌永不过期</div><div class="row-d">关闭后主令牌 7 天过期，到期后自动轮换新链接；切换为关闭时原永久链接立即失效，需要重新导入新链接。已有附加 Token 不受影响。</div></div><div class="row-r"><input class="switch" type="checkbox" data-a="toggleNever"' + (stt.tokenNeverExpire ? " checked" : "") + "></div></div>" +
      '<form data-form="password" class="form-grid" style="margin-top:12px">' +
      '<div class="field full"><label for="pwCur">当前密码</label><input class="input" id="pwCur" name="current" type="password" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="pwNext">新密码（至少 8 位）</label><input class="input" id="pwNext" name="next" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<div class="field"><label for="pwNext2">确认新密码</label><input class="input" id="pwNext2" name="next2" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<div class="full btn-row"><button class="btn" type="submit">修改密码</button><span class="hint" id="pwHint"></span></div></form></div>';

    // 诊断
    var diagHtml = "";
    if (S.ui.diag) {
      diagHtml = S.ui.diag.map(function (x) {
        return '<div class="diag-item"><span class="dot ' + esc(x.status) + '"></span><div><div class="diag-n">' + esc(x.name) + '</div><div class="diag-d">' + esc(x.detail) + "</div></div></div>";
      }).join("");
    } else {
      diagHtml = '<div class="hint">运行诊断会检查 KV、WARP 设备、Opera 落地、订阅缓存、Token、VPNGate、最近错误，以及面板域名的 ECH 发布状态。</div>';
    }
    html += '<div class="card"><div class="card-h"><div><div class="card-t">诊断</div><div class="card-d">逐项检查运行依赖与面板域名安全状态。</div></div><button class="btn sm" data-a="diagnose">' + I.refresh + '运行诊断</button></div>' + diagHtml + "</div>";

    // 通知（密钥类字段只写不读：留空保持不变，勾选清除才会清空）
    var sec = d.secretsSet || {};
    html += '<div class="card"><div class="card-h"><div><div class="card-t">通知</div><div class="card-d">重建失败、注册失败、登录被限速时推送。密钥字段留空表示不修改；需清除请勾选对应「清除」。</div></div></div>' +
      '<form data-form="notify" class="form-grid">' +
      '<div class="field"><label for="tgToken">Telegram Bot Token</label><input class="input mono" id="tgToken" name="tgToken" type="password" autocomplete="off" value="" placeholder="' + (sec.tgToken ? "已配置（留空保持不变）" : "123456:ABC...") + '">' +
      (sec.tgToken ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearTgToken"> 清除已保存的 Token</label>' : "") + '</div>' +
      '<div class="field"><label for="tgChat">Telegram Chat ID</label><input class="input mono" id="tgChat" name="tgChat" value="' + esc(stt.tgChat) + '" placeholder="123456789 或 -100..."></div>' +
      '<div class="field full"><label for="webhookUrl">Webhook URL（HTTPS）</label><input class="input mono" id="webhookUrl" name="webhookUrl" type="password" autocomplete="off" value="" placeholder="' + (sec.webhookUrl ? "已配置（留空保持不变）" : "https://example.com/hook") + '">' +
      (sec.webhookUrl ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearWebhook"> 清除已保存的 Webhook</label>' : "") + '</div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存通知设置</button><button class="btn ghost" type="button" data-a="testNotify">发送测试</button></div></form></div>';

    // 用量
    var usageHtml = '<div class="hint">可选：填入 Cloudflare Account ID 与只读 API Token（权限 Workers Analytics: Read），查看近 24 小时 Workers 请求与 KV 操作，提前感知免费额度。</div>';
    if (S.ui.usage) {
      var u = S.ui.usage;
      if (!u.ok) usageHtml = '<div class="hint">查询失败：' + esc(u.error || "未知错误") + "</div>";
      else usageHtml = u.items.map(function (it) {
        var pct = Math.max(0, Math.min(100, Math.round(it.value / it.limit * 100)));
        var cls = pct >= 90 ? "err" : pct >= 70 ? "warn" : "";
        return '<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(it.label) + '</span><span class="muted">' + esc(it.value.toLocaleString()) + " / " + esc(it.limit.toLocaleString()) + " · " + pct + '%</span></div><div class="meter ' + cls + '"><i style="width:' + pct + '%"></i></div></div>';
      }).join("");
    }
    html += '<div class="card"><div class="card-h"><div><div class="card-t">用量统计</div><div class="card-d">调用 Cloudflare GraphQL Analytics API。API Token 留空表示不修改。</div></div><button class="btn sm" data-a="usage">查询用量</button></div>' + usageHtml +
      '<form data-form="usage" class="form-grid" style="margin-top:14px">' +
      '<div class="field"><label for="cfAccountId">Account ID</label><input class="input mono" id="cfAccountId" name="cfAccountId" value="' + esc(stt.cfAccountId) + '" placeholder="32 位十六进制"></div>' +
      '<div class="field"><label for="cfApiToken">API Token</label><input class="input mono" id="cfApiToken" name="cfApiToken" type="password" autocomplete="off" value="" placeholder="' + (sec.cfApiToken ? "已配置（留空保持不变）" : "Workers Analytics: Read") + '">' +
      (sec.cfApiToken ? '<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" name="clearCfApiToken"> 清除已保存的 Token</label>' : "") + '</div>' +
      '<div class="full btn-row"><button class="btn" type="submit">保存用量设置</button></div></form></div>';

    // 备份
    html += '<div class="card"><div class="card-h"><div><div class="card-t">备份与恢复</div><div class="card-d">导出包含设置、附加 Token 与订阅信息；「含密钥」还会带上 WARP 私钥，请妥善保管。</div></div></div>' +
      '<div class="btn-row"><button class="btn" data-a="backup">导出设置</button><button class="btn" data-a="backup" data-secrets="1">导出（含密钥）</button></div>' +
      '<form data-form="restore" style="margin-top:14px"><div class="field"><label for="restoreText">粘贴备份 JSON</label><textarea class="input mono" id="restoreText" name="data" rows="3" placeholder=\'{"version":"2.3.0","settings":{...}}\'></textarea></div>' +
      '<div class="btn-row" style="margin-top:8px"><button class="btn" type="submit">从备份恢复</button><span class="hint">恢复设置后会自动重建订阅；是否恢复 WARP 设备取决于备份内容。</span></div></form>' +
      '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line-soft)"><div class="li-t" style="color:var(--err)">危险区域</div><div class="btn-row" style="margin-top:10px">' +
      '<button class="btn sm danger" data-a="resetSettings">重置设置</button><button class="btn sm danger" data-a="resetAll">清空全部数据</button></div></div></div>';

    // 关于
    html += '<div class="card"><div class="card-h"><div><div class="card-t">关于</div><div class="card-d">Opera-Masque Worker v' + esc(d.version) + ' · 单文件 Worker，零运行时依赖。</div></div><button class="btn sm" data-a="checkUpdate">检查更新</button></div>' +
      '<div class="hint">需要 mihomo Alpha（支持 masque 与 dialer-proxy）；VPNGate 家宽使用 openvpn 类型，需要较新版本。本项目仅供学习与个人自用，请遵守当地法律与 Cloudflare 服务条款。</div></div>';
    return html;
  }

  // ---- 页面：日志 ----
  function renderLogs() {
    var logs = S.d.logs || [];
    return '<div class="page-head"><div><h1>日志</h1><div class="sub">审计与重建记录 · 共 ' + logs.length + ' 条</div></div>' +
      '<div class="head-r"><button class="btn sm" data-a="reload">' + I.refresh + '刷新</button><button class="btn sm danger" data-a="clearLogs">' + I.trash + '清空</button></div></div>' +
      '<div class="card">' + logList(logs) + "</div>";
  }

  // ---- 渲染 ----
  function render() {
    var p = page();
    var v = $("#view");
    if (!v) return;
    var html = p === "sub" ? renderSub() : p === "routing" ? renderRouting() : p === "settings" ? renderSettings() : p === "logs" ? renderLogs() : renderOverview();
    v.innerHTML = html;
    $$(".nav a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("data-p") === p); });
    // 移动端格式切换显示
    var fm = $("#fmtMobile");
    if (fm) fm.style.display = window.matchMedia("(max-width:860px)").matches ? "" : "none";
  }

  async function refreshAll() {
    await reload();
    render();
  }

  // ---- 表单序列化 ----
  function readForm(f) {
    var out = {};
    $$("[name]", f).forEach(function (el) {
      if (el.type === "checkbox") out[el.name] = el.checked;
      else if (el.type === "number") out[el.name] = el.value === "" ? 0 : Number(el.value);
      else out[el.name] = el.value;
    });
    return out;
  }

  async function saveAndRebuild(url, body, btn, okMsg) {
    return withBtn(btn, async function () {
      var j = await post(url, body);
      await reload();
      render();
      toast(j.warning ? (okMsg + "，但重建有提示：" + j.warning) : okMsg, j.warning ? "" : "ok");
      return j;
    });
  }

  // ---- 事件：点击 ----
  var A = {
    async refresh(el) {
      await withBtn(el, async function () {
        await refresh();
        render();
      });
    },
    async register(el) {
      if (S.d.warp) {
        var ok = await confirmDlg({ title: "更换外层 WARP 设备", message: "将注册新的外层 MASQUE 设备，旧的 29 个接入点节点会失效，订阅链接不变。", okText: "继续更换" });
        if (!ok) return;
      }
      await withBtn(el, async function () {
        await post("/api/actions/register-warp", {});
        await reload(); render();
        toast("WARP 注册成功，正在生成订阅…", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    async registerInner(el) {
      if (S.d.warpInner) {
        var ok = await confirmDlg({ title: "更换内层 WARP 设备", message: "将注册新的内层 MASQUE 设备，MasqueOverMasque 节点会更新。", okText: "继续更换" });
        if (!ok) return;
      }
      await withBtn(el, async function () {
        await post("/api/actions/register-inner", {});
        await reload(); render();
        toast("内层 WARP 注册成功", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    async resetWarp(el) {
      var ok = await confirmDlg({ title: "重注册外层 WARP", message: "将先注册新的外层设备，成功后再替换旧设备；若注册失败，旧设备保持可用。", okText: "重新注册", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        await post("/api/actions/reset-warp", {});
        await reload(); render();
        toast("已重注册外层 WARP", "ok");
        try { await refresh(); render(); } catch (e) { toast("订阅重建失败：" + e.message, "err"); }
      });
    },
    copy(el) {
      var v = el.getAttribute("data-v") || "clash";
      var link = S.d.links ? S.d.links[v] : "";
      var input = $("#subLink");
      if (input && input.value) link = input.value;
      copyText(link).then(function () { toast("已复制到剪贴板", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    copyNewToken() {
      var input = $("#newTokInput");
      if (input) copyText(input.value).then(function () { toast("已复制", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    copyImport(el) {
      var f = S.ui.fmt || "clash";
      var link = (S.d.links && S.d.links[f]) || "";
      var input = $("#subLink");
      if (input && input.value) link = input.value;
      var cmd = f === "clash" ? "clash://install-config?url=" + encodeURIComponent(link) : link;
      copyText(cmd).then(function () { toast("已复制导入命令", "ok"); }, function () { toast("复制失败，请手动选择复制", "err"); });
    },
    async rotateVgToken(el) {
      var ok = await confirmDlg({ title: "轮换 VPNGate 内部 Token", message: "将生成新的内部 Token 并重建订阅；旧订阅里的 VPNGate 节点源地址会立即失效，需要重新导入订阅。", okText: "轮换并重建", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        var j = await post("/api/actions/rotate-vg-token", {});
        await reload(); render();
        toast(j.warning ? ("已轮换，但重建有提示：" + j.warning) : "已轮换内部 Token 并重建订阅", j.warning ? "" : "ok");
      });
    },
    async logout(el) {
      await withBtn(el, async function () {
        await post("/logout", {});
        location.href = "/";
      });
    },
    dl(el) {
      var v = el.getAttribute("data-v") || "clash";
      var link = (S.d.links && S.d.links[v]) || "";
      if (!link) { toast("暂无可下载的订阅链接", "err"); return; }
      var a = document.createElement("a");
      a.href = link; a.download = FORMATS[v] ? FORMATS[v].file : "subscription.yaml";
      document.body.appendChild(a); a.click(); a.remove();
    },
    qr() { S.ui.qr = !S.ui.qr; render(); },
    fmt(el) { S.ui.fmt = el.getAttribute("data-v"); render(); },
    seg(el) {
      var name = el.getAttribute("data-seg"), v = el.getAttribute("data-v");
      var wrap = el.closest(".seg");
      $$("button", wrap).forEach(function (b) { b.classList.toggle("on", b === el); });
      var form = el.closest("form") || el.closest(".card");
      var hid = form ? form.querySelector('input[name="' + name + '"]') : null;
      if (hid) hid.value = v;
      if (name === "mode") {
        withBtn(el, async function () {
          try {
            var j = await post("/api/settings/general", { mode: v });
            await reload(); render();
            toast(j.warning ? ("已切换模式，但重建提示：" + j.warning) : "已切换为" + (v === "mom" ? " MoM 全家桶" : "基础 MASQUE"), j.warning ? "" : "ok");
          } catch (e) { render(); toast(e.message, "err"); }
        });
      }
    },
    async toggleNever(el) {
      try {
        await post("/api/settings/security", { tokenNeverExpire: el.checked });
        await reload(); render();
        toast("已更新主令牌策略", "ok");
      } catch (e) { el.checked = !el.checked; toast(e.message, "err"); }
    },
    async revokeToken(el) {
      var ok = await confirmDlg({ title: "吊销 Token", message: "吊销「" + el.getAttribute("data-name") + "」后，使用该 Token 的设备将无法再拉取订阅。", okText: "吊销", danger: true });
      if (!ok) return;
      await withBtn(el, async function () {
        await post("/api/tokens/revoke", { id: el.getAttribute("data-id") });
        await reload(); render();
        toast("已吊销", "ok");
      });
    },
    async reload() { await reload(); render(); toast("已刷新", "ok"); },
    async clearLogs() {
      var ok = await confirmDlg({ title: "清空日志", message: "将删除全部审计日志，不可恢复。", okText: "清空", danger: true });
      if (!ok) return;
      await post("/api/logs/clear", {});
      await reload(); render();
      toast("日志已清空", "ok");
    },
    async diagnose(el) {
      await withBtn(el, async function () {
        var j = await api("/api/diagnose");
        S.ui.diag = j.items || [];
        render();
      });
    },
    async usage(el) {
      await withBtn(el, async function () {
        var j = await api("/api/usage");
        S.ui.usage = j;
        render();
      });
    },
    async testNotify(el) {
      await withBtn(el, async function () {
        var j = await post("/api/actions/notify-test", {});
        toast(j.sent ? "已发送测试通知" : "未配置通知渠道", j.sent ? "ok" : "");
      });
    },
    async backup(el) {
      var secrets = el.getAttribute("data-secrets") === "1";
      if (secrets) {
        var ok = await confirmDlg({ title: "导出含密钥备份", message: "文件将包含 WARP 私钥与各种 Token，泄露即等于订阅被完全接管。", okText: "继续导出", danger: true });
        if (!ok) return;
      }
      var j = await api("/api/backup" + (secrets ? "?secrets=1" : ""));
      var blob = new Blob([JSON.stringify(j.backup, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "opera-masque-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      toast("备份已导出", "ok");
    },
    async resetSettings() {
      var ok = await confirmDlg({ title: "重置设置", message: "仅清除设置（SNI、传输、路由、通知等），保留密码、WARP 设备与订阅缓存。", okText: "重置设置", danger: true });
      if (!ok) return;
      var j = await post("/api/reset", { scope: "settings" });
      S.ui = { fmt: "clash", qr: false, diag: null, usage: null, newToken: null };
      await reload(); render();
      toast(j.warning ? ("设置已重置，但重建提示：" + j.warning) : "设置已重置并为默认配置重建订阅", j.warning ? "" : "ok");
    },
    async resetAll() {
      var ok = await confirmDlg({ title: "清空全部数据", message: "将删除密码、WARP 设备、Token、日志、订阅缓存等全部 KV 数据，且不可恢复。操作完成后需要重新初始化。", okText: "清空全部", danger: true });
      if (!ok) return;
      await post("/api/reset", { scope: "all" });
      location.href = "/";
    },
    async checkUpdate(el) {
      await withBtn(el, async function () {
        try {
          var j = await api("/api/check-update");
          if (j.hasUpdate) toast("发现新版本 " + j.latest + "（当前 " + j.current + "）", "ok");
          else toast(j.latest ? "已是最新版本 " + j.current : j.note || "未获取到版本信息", "ok");
        } catch (e) { toast(e.message, "err"); }
      });
    }
  };

  var FORMS = {
    async sni(data, f) {
      await saveAndRebuild("/api/settings/sni", data, f.querySelector("[type=submit]"), "SNI 已保存");
    },
    async transport(data, f) {
      await saveAndRebuild("/api/settings/transport", data, f.querySelector("[type=submit]"), "传输设置已保存");
    },
    async routing(data, f) {
      await saveAndRebuild("/api/settings/routing", data, f.querySelector("[type=submit]"), "分流设置已保存");
    },
    async vpngate(data, f) {
      await saveAndRebuild("/api/settings/vpngate", data, f.querySelector("[type=submit]"), "VPNGate 设置已保存");
    },
    async sub(data, f) {
      await saveAndRebuild("/api/settings/sub-path", data, f.querySelector("[type=submit]"), "订阅路径已更新");
    },
    async subinfo(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/sub-info", { quotaGB: Number(data.quotaGB) || 0, expireDate: data.expireDate || "" });
        await reload(); render();
        toast("订阅信息已保存", "ok");
      });
    },
    async token(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        var j = await post("/api/tokens", { name: data.name, days: Number(data.days) || 0, note: data.note || "" });
        await reload();
        S.ui.newToken = { name: j.record.name, link: j.link };
        render();
        toast("Token 已创建", "ok");
      });
    },
    async notify(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/notify", data);
        await reload(); render();
        toast("通知设置已保存", "ok");
      });
    },
    async usage(data, f) {
      await withBtn(f.querySelector("[type=submit]"), async function () {
        await post("/api/settings/usage", data);
        await reload(); render();
        toast("用量设置已保存", "ok");
      });
    },
    async password(data, f) {
      if (data.next !== data.next2) { toast("两次输入的新密码不一致", "err"); return; }
      await withBtn(f.querySelector("[type=submit]"), async function () {
        try {
          await post("/api/password", { current: data.current, next: data.next });
          toast("密码已修改，请重新登录", "ok");
          setTimeout(function () { location.href = "/"; }, 900);
        } catch (e) { toast(e.message, "err"); }
      });
    },
    async restore(data, f) {
      var raw = (data.data || "").trim();
      if (!raw) { toast("请先粘贴备份 JSON", "err"); return; }
      var parsed;
      try { parsed = JSON.parse(raw); } catch (e) { toast("JSON 格式不正确", "err"); return; }
      var ok = await confirmDlg({ title: "从备份恢复", message: "将覆盖当前设置" + (parsed.warp || parsed.warpInner ? "与 WARP 设备" : "") + "，并自动重建订阅。", okText: "恢复" });
      if (!ok) return;
      await withBtn(f.querySelector("[type=submit]"), async function () {
        try {
          var j = await post("/api/restore", { backup: parsed });
          await reload(); render();
          toast(j.warning ? ("已恢复，重建提示：" + j.warning) : "已恢复并重建订阅", j.warning ? "" : "ok");
        } catch (e) { toast(e.message, "err"); }
      });
    }
  };

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-a]") : null;
    if (!el) return;
    var name = el.getAttribute("data-a");
    if (name === "toggleNever") return;
    if (A[name]) {
      e.preventDefault();
      Promise.resolve(A[name](el, e)).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
    }
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute("data-a") === "toggleNever") {
      A.toggleNever(el).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
    }
    var chip = el && el.closest ? el.closest(".chip") : null;
    if (chip) {
      var cb = chip.querySelector("input");
      if (cb) chip.classList.toggle("on", cb.checked);
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest ? e.target.closest("form[data-form]") : null;
    if (!f) return;
    e.preventDefault();
    var h = FORMS[f.getAttribute("data-form")];
    if (h) Promise.resolve(h(readForm(f), f)).catch(function (err) { toast((err && err.message) || "操作失败", "err"); });
  });
  window.addEventListener("hashchange", function () { S.ui.qr = false; render(); });

  async function initApp() {
    var side = $("#side");
    if (side) {
      side.innerHTML =
        '<div class="brand"><div class="brand-mark">M</div><div><div class="brand-name">MASQUE</div><div class="brand-sub">Opera × WARP</div></div></div>' +
        '<nav class="nav">' +
        '<a href="#/overview" data-p="overview">' + I.overview + "<span>概览</span></a>" +
        '<a href="#/sub" data-p="sub">' + I.sub + "<span>订阅</span></a>" +
        '<a href="#/routing" data-p="routing">' + I.routing + "<span>路由</span></a>" +
        '<a href="#/settings" data-p="settings">' + I.settings + "<span>设置</span></a>" +
        '<a href="#/logs" data-p="logs">' + I.logs + "<span>日志</span></a>" +
        "</nav>" +
        '<div class="side-foot">' +
        '<button type="button" data-a="theme" id="themeBtn">' + I.moon + "<span>切换主题</span></button>" +
        '<button type="button" data-a="logout">' + I.logout + "<span>退出登录</span></button>" +
        '<div class="ver">v' + esc(S.d.version) + " · 单文件 Worker</div></div>";
      $("#themeBtn").addEventListener("click", themeToggle);
    }
    var tb = $("#themeBtnM");
    if (tb) tb.addEventListener("click", themeToggle);
    // 服务端注入的 boot 数据即最新快照，直接渲染，不再重复请求 /api/overview
    render();
  }

  if (mode === "app") initApp();
  else initAuth();
})();