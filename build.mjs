// 构建脚本：把 src/ 打包成根目录单文件 _worker.js（可直接粘贴到 Cloudflare 或 Pages 上传）
// 不依赖任何运行时库；产物 ESM 格式，export default { fetch, scheduled }
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const p = (...x) => path.join(root, ...x);

// 版本号单一来源校验：package.json 与 src/util.js 的 VERSION 必须一致，避免两处漂移
const pkg = JSON.parse(fs.readFileSync(p("package.json"), "utf8"));
const utilSrc = fs.readFileSync(p("src/util.js"), "utf8");
const utilVer = (utilSrc.match(/export const VERSION = "([^"]+)"/) || [])[1];
if (!utilVer) throw new Error("无法从 src/util.js 解析 VERSION");
if (utilVer !== pkg.version) {
  throw new Error(`版本号不一致：package.json=${pkg.version}，src/util.js=${utilVer}（请同步后重新构建）`);
}

const rawCss = fs.readFileSync(p("src/client/app.css"), "utf8");
// 把壁纸占位符替换为内联 data URI（CSP 已允许 img-src data:）
const toDataUri = (file) => "data:image/jpeg;base64," + fs.readFileSync(p("src/client", file)).toString("base64");
const css = rawCss
  .replace("__WALL_LIGHT__", () => toDataUri("wall-light.jpg"))
  .replace("__WALL_DARK__", () => toDataUri("wall-dark.jpg"));
if (/__WALL_(LIGHT|DARK)__/.test(css)) throw new Error("壁纸占位符未替换完全：请检查 src/client/app.css");
const clientJs = [fs.readFileSync(p("src/client/qr.js"), "utf8"), fs.readFileSync(p("src/client/app.js"), "utf8")].join("\n");

const result = await build({
  entryPoints: [p("src/index.js")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  write: false,
  charset: "utf8",
  legalComments: "none",
  logLevel: "warning"
});

let out = result.outputFiles[0].text;

if (!out.includes("/*__APP_CSS__*/") || !out.includes("/*__APP_JS__*/")) {
  throw new Error("UI 占位符缺失：请检查 src/ui.js");
}
if (/<\/script/i.test(clientJs)) throw new Error("客户端脚本里不能出现 </script 字面量");
if (/<\/style/i.test(css)) throw new Error("CSS 里不能出现 </style 字面量");

// 注入到服务端模板字符串里，需要转义反斜杠、反引号与 ${ 序列
const escLit = (s) => s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
out = out.replace("/*__APP_CSS__*/", () => escLit(css.trim()));
out = out.replace("/*__APP_JS__*/", () => escLit(clientJs.trim()));

fs.writeFileSync(p("_worker.js"), out);
const kb = (Buffer.byteLength(out, "utf8") / 1024).toFixed(1);
console.log(`built _worker.js (${kb} KB)`);