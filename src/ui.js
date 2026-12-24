// 管理页外壳（静态骨架 + 内联 CSS/JS），所有动态数据由客户端脚本通过 /api 获取
const CSS = `/*__APP_CSS__*/`;
const CLIENT_JS = `/*__APP_JS__*/`;

function bootJson(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const BRAND =
  '<div class="brand"><div class="brand-mark">M</div><div><div class="brand-name">MASQUE</div><div class="brand-sub">Opera × WARP</div></div></div>';

function authPage(kind) {
  const isSetup = kind === "setup";
  return (
    '<div class="auth"><div class="auth-card">' +
    BRAND +
    "<h1>" + (isSetup ? "初始化管理面板" : "登录管理面板") + "</h1>" +
    '<p class="muted">' +
    (isSetup
      ? "设置管理密码后即可注册 WARP 并生成订阅。密码至少 8 位，无法通过网页找回。若部署时设置了 SETUP_TOKEN，请在「初始化码」填写。"
      : "输入管理密码以管理订阅、线路与令牌。") +
    "</p>" +
    '<form id="authForm" method="post" action="' + (isSetup ? "/api/setup" : "/login") + '">' +
    '<div class="field"><label for="password">' + (isSetup ? "设置密码" : "管理密码") + "</label>" +
    '<input class="input" id="password" name="password" type="password" autocomplete="' + (isSetup ? "new-password" : "current-password") + '" required' + (isSetup ? ' minlength="8"' : "") + ' autofocus></div>' +
    (isSetup
      ? '<div class="field"><label for="password2">确认密码</label><input class="input" id="password2" name="password2" type="password" autocomplete="new-password" required minlength="8"></div>' +
        '<div class="field"><label for="setupToken">初始化码（如已配置 SETUP_TOKEN）</label><input class="input mono" id="setupToken" name="setupToken" type="password" autocomplete="off" placeholder="部署时设置了 SETUP_TOKEN 才需要填写"></div>'
      : "") +
    '<div class="auth-msg" id="authMsg"></div>' +
    '<button class="btn primary" type="submit" style="height:40px">' + (isSetup ? "完成初始化" : "登录") + "</button>" +
    "</form>" +
    '<div class="auth-foot">' + (isSetup ? "初始化后自动登录；订阅链接在生成后出现。" : "登录态 30 天 · 订阅链接不依赖登录") + "</div>" +
    "</div></div>"
  );
}

function gatePage() {
  return (
    '<div class="auth"><div class="auth-card">' +
    BRAND +
    "<h1>访问验证</h1>" +
    '<p class="muted">本站已开启访问密码，请输入访问密码后继续。</p>' +
    '<form id="authForm" method="post" action="/gate">' +
    '<div class="field"><label for="password">访问密码</label>' +
    '<input class="input" id="password" name="password" type="password" autocomplete="current-password" required autofocus></div>' +
    '<div class="auth-msg" id="authMsg"></div>' +
    '<button class="btn primary" type="submit" style="height:44px">进入</button>' +
    "</form>" +
    '<div class="auth-foot">访问密码由部署者在 Cloudflare 环境变量 <code class="mono">ACCESS_PASSWORD</code> 中设置 · 验证后本设备 30 天免输</div>' +
    "</div></div>"
  );
}

function noKvPage() {
  return (
    '<div class="auth"><div class="auth-card">' +
    BRAND +
    "<h1>缺少 KV 绑定</h1>" +
    '<p class="muted">当前 Worker / Pages 项目还没有绑定名为 <code class="mono">KV</code> 的 KV 命名空间。</p>' +
    '<div class="hint">在 Cloudflare 控制台的 Worker → 设置 → 绑定 中添加 KV 命名空间，变量名填 <code class="mono">KV</code>，保存后刷新本页。</div>' +
    "</div></div>"
  );
}

function appPage() {
  return (
    '<div class="app">' +
    '<aside class="side" id="side"></aside>' +
    '<div class="main">' +
    '<div class="topbar">' +
    BRAND +
    '<div class="topbar-r"><button class="btn icon ghost" id="themeBtnM" type="button" aria-label="切换主题">' +
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>' +
    "</button></div></div>" +
    '<div id="view"></div>' +
    "</div></div>" +
    '<dialog id="dlg" class="dlg"><div class="dlg-b"><div class="dlg-t" id="dlgT"></div><div class="dlg-m" id="dlgM"></div></div>' +
    '<div class="dlg-f"><button class="btn ghost" id="dlgCancel" type="button">取消</button><button class="btn primary" id="dlgOk" type="button">确定</button></div></dialog>'
  );
}

export function renderShell({ mode = "app", boot = null } = {}) {
  const body =
    mode === "setup" ? authPage("setup") :
    mode === "login" ? authPage("login") :
    mode === "gate" ? gatePage() :
    mode === "nokv" ? noKvPage() : appPage();
  const bootScript = boot ? `<script>window.__BOOT__=${bootJson(boot)};</script>` : "";
  return (
    "<!doctype html><html lang=\"zh-CN\">" +
    '<head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="color-scheme" content="light dark">' +
    '<meta name="robots" content="noindex,nofollow">' +
    '<link rel="icon" href="data:,">' +
    "<title>MASQUE 管理面板</title>" +
    "<script>try{var t=localStorage.getItem('om-theme');document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script>" +
    "<style>" + CSS + "</style>" +
    "</head>" +
    '<body data-mode="' + (mode === "app" ? "app" : mode) + '">' +
    body +
    bootScript +
    "<script>" + CLIENT_JS + "</script>" +
    "</body></html>"
  );
}