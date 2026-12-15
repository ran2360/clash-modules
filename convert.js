#!/usr/bin/env node
/**
 * Loon 插件 (.lpx) → Clash / mihomo 模块 (.module) 转换器
 *
 * 用法:
 *   node convert.js            转换 config.js 里全部插件
 *   node convert.js bilibili   只转一个
 *
 * 输出:
 *   modules/<slug>.module
 *   modules/<slug>-req.js      （需要时）
 *   modules/<slug>-resp.js     （需要时）
 *   modules/_summary.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { PLUGINS, OUT_DIR, UA, rawBase } = require('./config');

/* ============================ 网络 ============================ */
const cache = new Map();

function fetchBuf(url, redirects = 0) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('重定向过多'));
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': UA } }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(fetchBuf(new URL(res.headers.location, url).href, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => { const b = Buffer.concat(chunks); cache.set(url, b); resolve(b); });
    });
    req.on('error', reject);
    req.setTimeout(30000, () => { req.destroy(); reject(new Error('超时')); });
  });
}
const fetchText = async u => (await fetchBuf(u)).toString('utf8');

/* ============================ 解析 .lpx ============================ */
function parseLoon(src) {
  const meta = {}, segs = {};
  let seg = null;
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    const m = line.match(/^#!\s*([A-Za-z_][\w-]*)\s*=\s*(.*)$/);
    if (m) { meta[m[1].toLowerCase()] = m[2].trim(); continue; }
    if (!line || /^[#;]/.test(line) || line.startsWith('//')) continue;
    const sm = line.match(/^\[([^\]]+)\]$/);
    if (sm) { seg = sm[1].toLowerCase().trim(); segs[seg] = segs[seg] || []; continue; }
    if (seg) segs[seg].push(line);
  }
  return { meta, segs };
}

/* ============================ 参数切分 ============================ */
/** 按顶层逗号切分，正确处理嵌套括号/引号/正则字面量 */
function splitArgs(s) {
  const out = [];
  let depth = 0, cur = '', i = 0, inStr = null, inRe = false, inCls = false;
  while (i < s.length) {
    const c = s[i];
    if (inStr) {
      cur += c;
      if (c === '\\') { cur += s[i + 1] || ''; i += 2; continue; }
      if (c === inStr) inStr = null;
      i++; continue;
    }
    if (inRe) {
      cur += c;
      if (c === '\\') { cur += s[i + 1] || ''; i += 2; continue; }
      if (c === '[') inCls = true;
      else if (c === ']') inCls = false;
      else if (c === '/' && !inCls) inRe = false;
      i++; continue;
    }
    if (c === '"' || c === "'") { inStr = c; cur += c; i++; continue; }
    if (c === '/' && depth === 0 && /[,(]\s*$/.test(cur + '(')) {
      // 判断是否为正则字面量起始（前面是 ( 或 , 或空白）
      inRe = true; cur += c; i++; continue;
    }
    if (c === '(' || c === '[' || c === '{') depth++;
    if (c === ')' || c === ']' || c === '}') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** 解析单个字面量参数 → {t:'str'|'num'|'bool'|'re'|'arr'|'raw', v} */
function parseLit(a) {
  a = a.trim();
  if (!a) return { t: 'raw', v: '' };
  if (/^\/.*\/[a-z]*$/s.test(a)) {
    const m = a.match(/^\/(.*)\/([a-z]*)$/s);
    let body = m[1];
    // Loon 的 .*? 在 JS 中语义相同，直接保留
    return { t: 're', v: body, flags: m[2] || '' };
  }
  if (/^".*"$/s.test(a) || /^'.*'$/s.test(a)) {
    const q = a[0];
    let body = a.slice(1, -1);
    // Loon 的 .lpx 里字符串用 \" \\ \n 等转义，需要还原成真正的字符
    body = body.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (all, esc) => {
      if (esc[0] === 'u' && esc.length === 5) return String.fromCharCode(parseInt(esc.slice(1), 16));
      if (esc[0] === 'x' && esc.length === 3) return String.fromCharCode(parseInt(esc.slice(1), 16));
      switch (esc) {
        case 'n': return '\n';
        case 'r': return '\r';
        case 't': return '\t';
        case 'b': return '\b';
        case 'f': return '\f';
        case '0': return '\0';
        case '\\': return '\\';
        case '"': return '"';
        case "'": return "'";
        case '/': return '/';
        default: return esc;
      }
    });
    return { t: 'str', v: body };
  }
  if (/^-?\d+(\.\d+)?$/.test(a)) return { t: 'num', v: Number(a) };
  if (a === 'true') return { t: 'bool', v: true };
  if (a === 'false') return { t: 'bool', v: false };
  if (a === 'null') return { t: 'null', v: null };
  if (a.startsWith('[') && a.endsWith(']')) {
    return { t: 'arr', v: splitArgs(a.slice(1, -1)).map(parseLit) };
  }
  return { t: 'raw', v: a };
}

/* ============================ 重写行解析 ============================ */
function parseRewrite(line) {
  const m = line.match(/^(request|response)\s+if\s+\$\{url\}\s*~=\s*\/(.+?)\/([a-z]*)\s+then\s+(.+)$/is);
  if (!m) return null;
  return { phase: m[1].toLowerCase(), pattern: m[2], flags: m[3] || '', action: m[4].trim(), raw: line };
}

/** 把动作字符串拆成 {name, args:[lit]} */
function parseAction(action) {
  const m = action.match(/^([A-Za-z_][\w.]*)\s*\(/);
  if (!m) {
    if (/^reject$/i.test(action)) return { name: 'reject', args: [] };
    if (/^30[27]$/.test(action)) return { name: 'redirect', args: [{ t: 'num', v: Number(action) }] };
    return { name: action.toLowerCase(), args: [] };
  }
  const name = m[1];
  // 找到匹配的右括号
  let depth = 0, end = -1, inStr = null, inRe = false, inCls = false;
  for (let i = m[0].length - 1; i < action.length; i++) {
    const c = action[i];
    if (inStr) { if (c === '\\') { i++; continue; } if (c === inStr) inStr = null; continue; }
    if (inRe) { if (c === '\\') { i++; continue; } if (c === '[') inCls = true; else if (c === ']') inCls = false; else if (c === '/' && !inCls) inRe = false; continue; }
    if (c === '"' || c === "'") { inStr = c; continue; }
    if (c === '/' && depth === 0 && /[,(]\s*$/.test(action.slice(0, i))) { inRe = true; continue; }
    if (c === '(') depth++;
    if (c === ')') { depth--; if (depth === 0) { end = i; break; } }
  }
  const inner = end > 0 ? action.slice(m[0].length, end) : '';
  const tail = end > 0 ? action.slice(end + 1) : '';
  return { name, args: inner ? splitArgs(inner).map(parseLit) : [], tail };
}

/* ============================ 规则转换 ============================ */
const NATIVE_RULE = new Set([
  'DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'DOMAIN-REGEX', 'GEOSITE',
  'IP-CIDR', 'IP-CIDR6', 'IP-SUFFIX', 'IP-ASN', 'GEOIP',
  'DST-PORT', 'SRC-PORT', 'NETWORK', 'MATCH',
]);

function convertRules(rules, policy) {
  const out = [], skip = [];
  for (const r of rules) {
    const parts = r.split(',').map(s => s.trim());
    const type = parts[0].toUpperCase();
    if (type === 'AND' || type === 'OR') {
      const dm = r.match(/DOMAIN(?:-SUFFIX|-KEYWORD)?\s*,\s*([^,)]+)/i);
      if (dm && /QUIC|UDP/i.test(r)) { out.push(`DOMAIN-SUFFIX,${dm[1].trim()},${policy}`); continue; }
      skip.push({ rule: r, reason: 'AND/OR 无法等价' });
      continue;
    }
    if (NATIVE_RULE.has(type)) {
      const value = parts[1];
      if (!value) { skip.push({ rule: r, reason: '缺域名' }); continue; }
      const extra = parts.slice(3).filter(x => /^no-resolve$/i.test(x));
      out.push([type, value, policy, ...extra].join(','));
      continue;
    }
    skip.push({ rule: r, reason: `非原生类型 ${type}` });
  }
  return { out, skip };
}

/* ============================ 内联脚本生成 ============================ */
/**
 * 每条 entry: { phase, pattern, flags, op, args }
 * op ∈ reject / redirect / json-delete / json-replace / json-jq / json-set /
 *       body-mock / body-replace / header-add / header-replace / url-replace
 */
function genScript(entries, slug, jqSources) {
  const needJq = entries.some(e => e.op === 'json-jq' || e.op === 'json-jq-file');

  let jqLib = '';
  if (needJq) {
    let src = fs.readFileSync(path.join(__dirname, 'lib', 'mini-jq.js'), 'utf8');
    // 去掉 CommonJS 导出尾巴，包成 IIFE 并返回 JQ
    src = src.replace(/\n?module\.exports\s*=\s*JQ;?\s*$/, '');
    src = src.replace(/\n?if\s*\(\s*typeof\s+module[\s\S]*$/, '');
    jqLib = 'var JQ = (function () {\n' + src + '\nreturn JQ;\n})();';
  }

  const jqFileMap = {};
  if (needJq) {
    for (const e of entries) {
      if (e.op === 'json-jq-file') {
        const key = e.args[0];
        if (key && jqSources[key]) jqFileMap[key] = jqSources[key];
      }
    }
  }

  const rulesJson = JSON.stringify(entries.map(e => ({
    phase: e.phase, pattern: e.pattern, flags: e.flags, op: e.op, args: e.args,
  })));

  const tpl = fs.readFileSync(path.join(__dirname, 'lib', 'runtime.tpl'), 'utf8');
  // 必须用函数式替换：替换串里的 $& $' $1 等会被当成特殊模式
  const fill = (s, k, v) => s.replace(k, () => v === undefined ? '' : v);
  let out = tpl;
  out = fill(out, '__SLUG__', slug);
  out = fill(out, '__JQ_LIB__', jqLib);
  out = fill(out, '__JQ_SRC__', JSON.stringify(jqFileMap));
  out = fill(out, '__RULES__', rulesJson);
  return out;
}

/* ============================ 主转换 ============================ */
async function fetchFirst(plugin) {
  const list = plugin.sources || (plugin.url ? [plugin.url] : []);
  const errs = [];
  for (const u of list) {
    try {
      const t = await fetchText(u);
      if (!t || t.length < 20) throw new Error('内容过短');
      return { text: t, from: u };
    } catch (e) {
      errs.push(`${u.replace(/^https?:\/\//, '').slice(0, 60)} → ${e.message}`);
    }
  }
  throw new Error('全部源失败: ' + errs.join(' ; '));
}

async function convertOne(plugin) {
  const src = await fetchFirst(plugin);
  const { meta, segs } = parseLoon(src.text);

  const policy = plugin.policy || 'REJECT';
  const { out: rules, skip: ruleSkip } = convertRules(segs['rule'] || [], policy);
  const warnings = ruleSkip.map(s => `规则跳过: ${s.reason} → ${s.rule}`);

  const reqEntries = [], respEntries = [];
  const nativeRewrite = [];
  const scriptEntries = [];
  const jqSources = {};
  let jqSeq = 0;

  const allRewrite = [...(segs['rewrite'] || []), ...(segs['script'] || [])];

  for (const line of allRewrite) {
    const rw = parseRewrite(line);
    if (!rw) { warnings.push('无法解析: ' + line.slice(0, 70)); continue; }
    const act = parseAction(rw.action);
    const nm = act.name.toLowerCase();
    const vals = act.args.map(a => a.v);

    // ---- 脚本直挂 ----
    if (nm === 'script') {
      const url = vals[0];
      if (!url) { warnings.push('脚本无 URL'); continue; }
      const extra = {};
      if (act.tail) for (const kv of act.tail.matchAll(/(\w+)\s*=\s*("[^"]*"|[\w.]+)/g)) {
        extra[kv[1].toLowerCase()] = kv[2].replace(/^"|"$/g, '');
      }
      scriptEntries.push({
        name: 'ext',
        type: rw.phase === 'request' ? 'http-request' : 'http-response',
        pattern: rw.pattern,
        path: url,
        requiresBody: String(extra['requires_body'] || 'true') !== 'false',
        timeout: extra['timeout'] || '10',
      });
      continue;
    }

    const entry = { phase: rw.phase, pattern: rw.pattern, flags: rw.flags, op: null, args: [] };
    const bucket = rw.phase === 'request' ? reqEntries : respEntries;

    // ---- 拦截类 ----
    if (nm === 'reject') {
      if (rw.phase === 'request') { nativeRewrite.push({ pattern: rw.pattern, kind: 'reject' }); continue; }
      entry.op = 'reject'; entry.args = [Number(vals[0]) || 200]; bucket.push(entry); continue;
    }
    if (nm === 'reject_dict') { entry.op = 'reject-dict'; entry.args = [Number(vals[0]) || 200]; bucket.push(entry); continue; }
    if (nm === 'reject_img') { entry.op = 'reject-img'; entry.args = [Number(vals[0]) || 200]; bucket.push(entry); continue; }
    if (nm === 'reject_200' || nm === 'reject_204') { entry.op = 'reject-empty'; entry.args = [Number(vals[0]) || 200]; bucket.push(entry); continue; }

    // ---- 重定向 / URL 改 ----
    if (nm === 'redirect' || nm === 'url.302') {
      const code = nm === 'url.302' ? 302 : (Number(vals[0]) || 307);
      const target = nm === 'url.302' ? vals[0] : vals[1];
      if (rw.phase === 'request' && !/\$\{urlMatch/.test(String(target || ''))) {
        nativeRewrite.push({ pattern: rw.pattern, kind: 'redirect', to: target, code });
        continue;
      }
      entry.op = 'redirect'; entry.args = [code, String(target || '')]; bucket.push(entry); continue;
    }
    if (nm === 'url.replace') {
      entry.op = 'url-replace'; entry.args = [String(vals[0] || '')]; bucket.push(entry); continue;
    }

    // ---- JSON 类 ----
    if (nm === 'response.json.delete' || nm === 'json.delete') {
      entry.op = 'json-delete';
      const first = act.args[0];
      entry.args = [first && first.t === 'arr' ? first.v.map(x => x.v) : [vals[0]]];
      bucket.push(entry); continue;
    }
    if (nm === 'response.json.replace' || nm === 'json.replace') {
      entry.op = 'json-replace';
      const p0 = act.args[0], p1 = act.args[1];
      const paths = p0 && p0.t === 'arr' ? p0.v.map(x => x.v) : p0 && p0.v;
      let values;
      if (p1 && p1.t === 'arr') values = p1.v.map(x => x.v);
      else values = p1 ? p1.v : null;
      entry.args = [paths, values];
      bucket.push(entry); continue;
    }
    if (nm === 'response.json.set' || nm === 'json.set') {
      entry.op = 'json-set';
      const p0 = act.args[0], p1 = act.args[1];
      entry.args = [p0 ? p0.v : '', p1 ? (p1.t === 'arr' ? p1.v.map(x => x.v) : p1.v) : null];
      bucket.push(entry); continue;
    }
    if (nm === 'response.json.jq' || nm === 'json.jq') {
      entry.op = 'json-jq'; entry.args = [String(vals[0] || '')]; bucket.push(entry); continue;
    }
    if (nm === 'response.json.jq_file' || nm === 'json.jq_file') {
      const u = String(vals[0] || '');
      try {
        if (!jqSources[u]) jqSources[u] = await fetchText(u);
      } catch (e) { warnings.push('jq 文件下载失败: ' + u); }
      entry.op = 'json-jq-file'; entry.args = [u]; bucket.push(entry); continue;
    }

    // ---- body 类 ----
    if (nm === 'response.body.mock' || nm === 'body.mock') {
      entry.op = 'body-mock';
      const a0 = act.args[0];
      const a1 = act.args[1];
      const a2 = act.args[2];
      const a3 = act.args[3];
      entry.args = [
        a0 ? a0.v : 'text',
        a1 ? (a1.t === 'arr' ? a1.v.map(x => x.v) : a1.v) : '',
        a2 && a2.t === 'num' ? a2.v : 200,
        a3 && a3.t === 'bool' ? a3.v : false,
      ];
      bucket.push(entry); continue;
    }
    if (nm === 'response.body.mock_file' || nm === 'body.mock_file') {
      let content = '';
      try { content = await fetchText(String(vals[1] || '')); } catch (e) { warnings.push('mock 文件下载失败'); }
      entry.op = 'body-mock'; entry.args = ['text', content, 200, false];
      bucket.push(entry); continue;
    }
    if (nm === 'response.body.replace' || nm === 'body.replace') {
      entry.op = 'body-replace';
      entry.args = [String(vals[0] || ''), String(vals[1] || '')];
      bucket.push(entry); continue;
    }

    // ---- header 类 ----
    if (nm === 'response.header.add' || nm === 'header.add') {
      entry.op = 'header-add'; entry.args = [String(vals[0] || ''), String(vals[1] || '')];
      bucket.push(entry); continue;
    }
    if (/^(requ?est|response)\.header\.replace$/.test(nm) || nm === 'header.replace') {
      entry.op = 'header-replace';
      entry.args = [String(vals[0] || ''), String(vals[1] || ''), String(vals[2] || '')];
      bucket.push(entry); continue;
    }

    warnings.push(`未支持动作 ${nm}: ` + line.slice(0, 90));
  }

  // ---- MITM ----
  let hosts = [];
  for (const l of (segs['mitm'] || [])) {
    const hm = l.match(/hostname\s*=\s*(.+)$/i);
    if (hm) hosts.push(...hm[1].split(',').map(s => s.trim()).filter(Boolean));
  }
  hosts = [...new Set(hosts)];

  // ---- 生成脚本产物 ----
  const files = {};
  const scriptLinesOut = [];
  const modNameSafe = (meta.name || plugin.slug)
    .replace(/[\r\n]/g, '')
    .replace(/[=,]/g, '')
    .trim();

  // 把多条 pattern 合成一个 Clash pattern：去掉每个的起始锚点，再统一加 ^ 和分组
  const joinPat = pats => {
    const uniq = [...new Set(pats)];
    const stripped = uniq.map(p => p.replace(/^\^/, ''));
    return stripped.length === 1
      ? `^${stripped[0]}`
      : `^(?:${stripped.join('|')})`;
  };

  if (reqEntries.length) {
    files[`${plugin.slug}-req.js`] = genScript(reqEntries, plugin.slug + ' request', jqSources);
    scriptLinesOut.push(`${modNameSafe}-请求 = type=http-request,pattern=${joinPat(reqEntries.map(e => e.pattern))},requires-body=false,timeout=10,script-path=${rawBase}/${OUT_DIR}/${plugin.slug}-req.js`);
  }
  if (respEntries.length) {
    files[`${plugin.slug}-resp.js`] = genScript(respEntries, plugin.slug + ' response', jqSources);
    scriptLinesOut.push(`${modNameSafe}-响应 = type=http-response,pattern=${joinPat(respEntries.map(e => e.pattern))},requires-body=true,timeout=10,script-path=${rawBase}/${OUT_DIR}/${plugin.slug}-resp.js`);
  }
  for (let si = 0; si < scriptEntries.length; si++) {
    const s = scriptEntries[si];
    scriptLinesOut.push(`${modNameSafe}-${si} = type=${s.type},pattern=^${s.pattern.replace(/^\^/, '')},requires-body=${s.requiresBody},timeout=${s.timeout},script-path=${s.path}`);
  }

  // ---- 拼装模块 ----
  const L = [];
  L.push(`#!name=${modNameSafe}`);
  const descRaw = (meta.desc || '')
    .replace(/\\n/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const desc = descRaw.slice(0, 280);
  const counts = [];
  if (rules.length) counts.push(`${rules.length} 条域名规则`);
  if (nativeRewrite.length) counts.push(`${nativeRewrite.length} 条 URL 重写`);
  if (respEntries.length) counts.push(`${respEntries.length} 个响应脚本动作`);
  if (reqEntries.length) counts.push(`${reqEntries.length} 个请求脚本动作`);
  if (scriptEntries.length) counts.push(`${scriptEntries.length} 个外部脚本`);
  L.push(`#!desc=${desc}${desc ? ' ' : ''}${counts.length ? `【${counts.join('、')}】` : ''}${plugin.note ? ' ' + plugin.note : ''}`.slice(0, 900));
  if (meta.homepage) L.push(`#!homepage=${meta.homepage}`);
  if (meta.icon) L.push(`#!icon=${meta.icon}`);
  L.push(`#!tag=去广告`);
  L.push(`#!system=ios`);
  L.push(`#!date=${new Date().toISOString().slice(0, 10)}`);
  L.push(`#!source=${plugin.url}`);
  L.push('');

  if (rules.length) { L.push('[Rule]'); rules.forEach(r => L.push(r)); L.push(''); }
  if (nativeRewrite.length) {
    L.push('[URL Rewrite]');
    nativeRewrite.forEach(r => {
      if (r.kind === 'reject') L.push(`${r.pattern} - reject`);
      else L.push(`${r.pattern} ${r.to} ${r.code === 302 ? 302 : 307}`);
    });
    L.push('');
  }
  if (scriptLinesOut.length) { L.push('[Script]'); scriptLinesOut.forEach(s => L.push(s)); L.push(''); }
  if (hosts.length) { L.push('[MITM]'); L.push('hostname = %APPEND% ' + hosts.join(', ')); L.push(''); }

  return {
    slug: plugin.slug,
    module: L.join('\n'),
    files,
    stats: {
      rules: rules.length, urlRewrite: nativeRewrite.length,
      scripts: scriptEntries.length,
      reqActions: reqEntries.length, respActions: respEntries.length,
      mitm: hosts.length, jq: Object.keys(jqSources).length,
      warnings,
    },
  };
}

/* ============================ 入口 ============================ */
(async () => {
  const only = process.argv[2];
  const list = only ? PLUGINS.filter(p => p.slug.toLowerCase() === only.toLowerCase()) : PLUGINS;
  if (!list.length) { console.error('没有匹配的插件: ' + only); process.exit(1); }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const summary = [];

  for (const p of list) {
    try {
      process.stdout.write(`转换 ${p.slug} ... `);
      const r = await convertOne(p);
      fs.writeFileSync(path.join(OUT_DIR, r.slug + '.module'), r.module, 'utf8');
      for (const [fn, body] of Object.entries(r.files)) {
        fs.writeFileSync(path.join(OUT_DIR, fn), body, 'utf8');
      }
      console.log(`OK  规则${r.stats.rules} 重写${r.stats.urlRewrite} 脚本${r.stats.scripts} 请求${r.stats.reqActions} 响应${r.stats.respActions} jq${r.stats.jq} MITM${r.stats.mitm}` +
        (r.stats.warnings.length ? `  ⚠${r.stats.warnings.length}` : ''));
      summary.push({ slug: p.slug, ok: true, ...r.stats });
    } catch (e) {
      console.log('失败: ' + e.message);
      summary.push({ slug: p.slug, ok: false, error: e.message });
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, '_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  const okn = summary.filter(s => s.ok).length;
  const tw = summary.reduce((a, s) => a + (s.warnings ? s.warnings.length : 0), 0);
  console.log(`\n完成 ${okn}/${list.length}   警告合计 ${tw}`);
  if (tw) {
    console.log('\n--- 警告明细 ---');
    summary.filter(s => s.warnings && s.warnings.length).forEach(s => {
      console.log(`[${s.slug}]`);
      s.warnings.slice(0, 12).forEach(w => console.log('   ' + w));
      if (s.warnings.length > 12) console.log(`   ... 另有 ${s.warnings.length - 12} 条`);
    });
  }
})();

