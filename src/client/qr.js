// 轻量二维码编码器（Byte 模式 / ECC M / 版本 1-20 自动），零依赖，生成 SVG
// 算法遵循 ISO/IEC 18004；用于在订阅页展示带 Token 的链接（纯本地渲染，不请求第三方服务）
(function (g) {
  "use strict";
  // 版本 1..20（下标即版本号）ECC 级别 M 的参数
  var EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 30, 30, 28];
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 12, 13, 14];
  var TOTAL_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085];
  var ALIGN = [
    [], [],
    [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
    [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]
  ];

  // GF(256) 表，本原多项式 0x11D
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function polyMul(a, b) {
    var r = new Array(a.length + b.length - 1).fill(0);
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) r[i + j] ^= mul(a[i], b[j]);
    return r;
  }
  function rsGen(deg) {
    var p = [1];
    for (var i = 0; i < deg; i++) p = polyMul(p, [1, EXP[i]]);
    return p;
  }
  function rsRemainder(data, gen) {
    var res = data.concat(new Array(gen.length - 1).fill(0));
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (!coef) continue;
      for (var j = 0; j < gen.length; j++) res[i + j] ^= mul(gen[j], coef);
    }
    return res.slice(data.length);
  }

  function utf8Bytes(str) {
    var out = [];
    var s = unescape(encodeURIComponent(String(str)));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function pickVersion(len) {
    for (var v = 1; v <= 20; v++) {
      var capCw = TOTAL_CW[v] - EC_PER_BLOCK[v] * NUM_BLOCKS[v];
      var need = 4 + (v <= 9 ? 8 : 16) + len * 8;
      if (need <= capCw * 8) return v;
    }
    return -1;
  }

  function encodeData(bytes, ver) {
    var capCw = TOTAL_CW[ver] - EC_PER_BLOCK[ver] * NUM_BLOCKS[ver];
    var bits = [];
    function push(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4);
    push(bytes.length, ver <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var capBits = capCw * 8;
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var out = [];
    for (var k = 0; k < bits.length; k += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[k + j];
      out.push(b);
    }
    var pad = [0xec, 0x11], pi = 0;
    while (out.length < capCw) out.push(pad[pi++ & 1]);
    return out;
  }

  function addEcc(dataCw, ver) {
    var nb = NUM_BLOCKS[ver], ecLen = EC_PER_BLOCK[ver], rawCw = TOTAL_CW[ver];
    var numShort = nb - (rawCw % nb);
    var shortLen = Math.floor(rawCw / nb);
    var dataShort = shortLen - ecLen;
    var gen = rsGen(ecLen);
    var blocks = [], pos = 0;
    for (var i = 0; i < nb; i++) {
      var len = dataShort + (i < numShort ? 0 : 1);
      var d = dataCw.slice(pos, pos + len);
      pos += len;
      blocks.push({ data: d, ecc: rsRemainder(d, gen) });
    }
    var out = [];
    var maxData = dataShort + 1;
    for (var c = 0; c < maxData; c++) for (var bi = 0; bi < nb; bi++) if (c < blocks[bi].data.length) out.push(blocks[bi].data[c]);
    for (var e = 0; e < ecLen; e++) for (var bj = 0; bj < nb; bj++) out.push(blocks[bj].ecc[e]);
    return out;
  }

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  function buildMatrix(text, forceMask) {
    var bytes = utf8Bytes(text);
    var ver = pickVersion(bytes.length);
    if (ver < 0) throw new Error("QR: 内容过长");
    var cw = addEcc(encodeData(bytes, ver), ver);
    var size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) {
      mod.push(new Uint8Array(size));
      fn.push(new Uint8Array(size));
    }
    function setFn(x, y, dark) { mod[y][x] = dark ? 1 : 0; fn[y][x] = 1; }
    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var xx = cx + dx, yy = cy + dy;
          if (xx < 0 || xx >= size || yy < 0 || yy >= size) continue;
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFn(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
    function drawAlign(cx, cy) {
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function drawFormat(mask) {
      var data = mask; // ECC M 的格式位为 00
      var rem = data;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      for (var a = 0; a <= 5; a++) setFn(8, a, getBit(bits, a));
      setFn(8, 7, getBit(bits, 6));
      setFn(8, 8, getBit(bits, 7));
      setFn(7, 8, getBit(bits, 8));
      for (var b = 9; b < 15; b++) setFn(14 - b, 8, getBit(bits, b));
      for (var c = 0; c < 8; c++) setFn(size - 1 - c, 8, getBit(bits, c));
      for (var d = 8; d < 15; d++) setFn(8, size - 15 + d, getBit(bits, d));
      setFn(8, size - 8, true);
    }
    function drawVersion() {
      if (ver < 7) return;
      var rem = ver;
      for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var bits = (ver << 12) | rem;
      for (var j = 0; j < 18; j++) {
        var bit = getBit(bits, j);
        var a = size - 11 + (j % 3), b = Math.floor(j / 3);
        setFn(a, b, bit);
        setFn(b, a, bit);
      }
    }

    // 功能图形
    for (var t = 0; t < size; t++) { setFn(6, t, t % 2 === 0); setFn(t, 6, t % 2 === 0); }
    drawFinder(3, 3); drawFinder(size - 4, 3); drawFinder(3, size - 4);
    var pos = ALIGN[ver];
    for (var i2 = 0; i2 < pos.length; i2++) {
      for (var j2 = 0; j2 < pos.length; j2++) {
        var px = pos[i2], py = pos[j2];
        if ((px === 6 && py === 6) || (px === 6 && py === size - 7) || (py === 6 && px === size - 7)) continue;
        drawAlign(px, py);
      }
    }
    drawFormat(0);
    drawVersion();

    // 数据区蛇形填充
    var bitIdx = 0, totalBits = cw.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var jj = 0; jj < 2; jj++) {
          var x = right - jj;
          var upward = ((right + 1) & 2) === 0;
          var yy = upward ? size - 1 - vert : vert;
          if (!fn[yy][x] && bitIdx < totalBits) {
            mod[yy][x] = (cw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
        }
      }
    }

    function maskFn(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
    }
    function applyMask(mask) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && maskFn(mask, x, y)) mod[y][x] ^= 1;
    }
    function penalty() {
      var score = 0, x, y, run, dark;
      for (y = 0; y < size; y++) {
        run = 1;
        for (x = 1; x < size; x++) {
          if (mod[y][x] === mod[y][x - 1]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (x = 0; x < size; x++) {
        run = 1;
        for (y = 1; y < size; y++) {
          if (mod[y][x] === mod[y - 1][x]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
        dark = mod[y][x];
        if (dark === mod[y][x + 1] && dark === mod[y + 1][x] && dark === mod[y + 1][x + 1]) score += 3;
      }
      var pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      var patR = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      for (y = 0; y < size; y++) {
        for (x = 0; x <= size - 11; x++) {
          var okA = true, okB = true, okC = true, okD = true;
          for (var k = 0; k < 11; k++) {
            if (mod[y][x + k] !== pat[k]) okA = false;
            if (mod[y][x + k] !== patR[k]) okB = false;
            if (mod[x + k][y] !== pat[k]) okC = false;
            if (mod[x + k][y] !== patR[k]) okD = false;
          }
          if (okA) score += 40;
          if (okB) score += 40;
          if (okC) score += 40;
          if (okD) score += 40;
        }
      }
      return score;
    }

    var best = 0, bestScore = Infinity;
    if (typeof forceMask === "number" && forceMask >= 0 && forceMask <= 7) {
      best = forceMask;
    } else {
      for (var m = 0; m < 8; m++) {
        applyMask(m);
        var sc = penalty();
        if (sc < bestScore) { bestScore = sc; best = m; }
        applyMask(m);
      }
    }
    applyMask(best);
    drawFormat(best);
    return { size: size, version: ver, mask: best, modules: mod };
  }

  function toSvg(text, opt) {
    opt = opt || {};
    var border = opt.border == null ? 4 : opt.border;
    var dark = opt.dark || "#111318";
    var light = opt.light || "#ffffff";
    var m = buildMatrix(text);
    var n = m.size + border * 2;
    var d = "";
    for (var y = 0; y < m.size; y++) {
      for (var x = 0; x < m.size; x++) {
        if (m.modules[y][x]) d += "M" + (x + border) + " " + (y + border) + "h1v1h-1z";
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + " " + n + '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="' + n + '" height="' + n + '" fill="' + light + '"/><path d="' + d + '" fill="' + dark + '"/></svg>';
  }

  g.QR = { matrix: buildMatrix, svg: toSvg };
})(typeof window !== "undefined" ? window : globalThis);