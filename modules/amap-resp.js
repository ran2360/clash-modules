/* 由 clash-modules 自动生成 — amap response
 * 上游 Loon 插件机械改写，请勿手改。
 * 重新生成: https://github.com/ran2360/clash-modules  →  convert.js
 */
var JQ = (function () {
/**
 * mini-jq v3 —— jq 子集解释器（运行期使用，随模块脚本下发）
 *
 * 覆盖 Loon 去广告插件及 kelee.one JQLang 资源实际用到的写法：
 *   路径      .a.b  .a[0]  .a[]  .[]?  ."key"
 *   删除      del(.a, .b[] | select(cond))
 *   赋值      .a = v   .a |= f   .a[][]?= v
 *   定义      def f: expr;   def f($v; g): expr;      （$参数=值参数，裸名=过滤器参数）
 *   变量      expr as $x | ...       $x
 *   控制      if/then/elif/else/end   try expr catch h   //   and or not
 *   集合      map  select  with_entries  to_entries  from_entries  walk  IN
 *              has  getpath  setpath  delpaths  type  length  keys  add  flatten
 *              first  last  empty  any  all  values  arrays  objects  strings
 *   字符串    test  match  split  join  startswith  endswith  tostring  tonumber
 *              ascii_downcase  ascii_upcase  ltrimstr  rtrimstr  reverse
 *   转换      tojson  fromjson
 *
 * 不支持（抛错，调用方降级为原样放行）：
 *   reduce/foreach、字符串插值 "\(...)"、@base64 等格式化器、
 *   切片 .[a:b]、input/inputs、limit/first(n)
 */

var JQ_EMPTY = { __jq_empty__: true };

/* ============================ 词法 ============================ */
function jqLex(s) {
  var t = [], i = 0;
  var PUNCT = ['.|=', '|=', '==', '!=', '<=', '>=', '//', '?=', '..',
    '.', '=', '|', ',', ';', ':', '(', ')', '[', ']', '{', '}',
    '<', '>', '+', '-', '*', '/', '?'];

  while (i < s.length) {
    var c = s[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (c === '#') { while (i < s.length && s[i] !== '\n') i++; continue; }

    // 字符串
    if (c === '"') {
      var j = i + 1, out = '';
      while (j < s.length) {
        if (s[j] === '\\') {
          var n = s[j + 1];
          if (n === 'n') out += '\n';
          else if (n === 't') out += '\t';
          else if (n === 'r') out += '\r';
          else if (n === 'b') out += '\b';
          else if (n === 'f') out += '\f';
          else if (n === 'u') { out += String.fromCharCode(parseInt(s.substr(j + 2, 4), 16)); j += 4; }
          else out += n;
          j += 2; continue;
        }
        if (s[j] === '"') break;
        out += s[j]; j++;
      }
      t.push({ k: 'str', v: out }); i = j + 1; continue;
    }

    // 变量 $name
    if (c === '$') {
      var jv = i + 1;
      while (jv < s.length && /[A-Za-z0-9_]/.test(s[jv])) jv++;
      t.push({ k: 'var', v: s.slice(i + 1, jv) }); i = jv; continue;
    }

    // 数字
    if (/[0-9]/.test(c) || (c === '-' && /[0-9]/.test(s[i + 1] || ''))) {
      var j2 = i;
      if (s[j2] === '-') j2++;
      while (j2 < s.length && /[0-9.eE]/.test(s[j2])) j2++;
      t.push({ k: 'num', v: parseFloat(s.slice(i, j2)) }); i = j2; continue;
    }

    // 标识符 / 关键字
    if (/[A-Za-z_]/.test(c)) {
      var j3 = i;
      while (j3 < s.length && /[A-Za-z0-9_]/.test(s[j3])) j3++;
      t.push({ k: 'id', v: s.slice(i, j3) }); i = j3; continue;
    }

    var matched = null;
    for (var p = 0; p < PUNCT.length; p++) {
      if (s.substr(i, PUNCT[p].length) === PUNCT[p]) { matched = PUNCT[p]; break; }
    }
    if (matched) { t.push({ k: 'p', v: matched }); i += matched.length; continue; }
    throw new Error('jq 词法错误: ' + c);
  }
  t.push({ k: 'eof' });
  return t;
}

/* ============================ 语法 ============================ */
var JQ_KEYWORDS = ['then', 'else', 'elif', 'end', 'and', 'or', 'as',
  'def', 'reduce', 'foreach', 'label', 'import', 'include', 'catch', 'try'];

function jqParse(text) {
  var T = jqLex(text), Pos = 0, DEFS = {};

  function peek(n) { return T[Pos + (n || 0)]; }
  function next() { return T[Pos++]; }
  function isP(v) { var x = peek(); return x.k === 'p' && x.v === v; }
  function isId(v) { var x = peek(); return x.k === 'id' && x.v === v; }
  function eatP(v) { if (!isP(v)) throw new Error('jq 语法: 期待 ' + v + '，得到 ' + JSON.stringify(peek())); Pos++; }
  function eatId(v) { if (!isId(v)) throw new Error('jq 语法: 期待 ' + v + '，得到 ' + JSON.stringify(peek())); Pos++; }

  function parse() {
    while (isId('def')) parseDef();
    var e = parseExpr();
    if (peek().k !== 'eof') throw new Error('jq 语法: 多余内容 ' + JSON.stringify(peek()));
    return e;
  }

  function parseDef() {
    eatId('def');
    var name = next().v;
    var params = [];
    if (isP('(')) {
      next();
      while (!isP(')')) {
        var pt = next();
        if (pt.k === 'var') params.push({ v: true, name: pt.v });
        else if (pt.k === 'id') params.push({ v: false, name: pt.v });
        else throw new Error('jq 语法: 参数非法');
        if (isP(';') || isP(',')) next();
      }
      eatP(')');
    }
    eatP(':');
    var body = parseExpr();
    eatP(';');
    DEFS[name] = { params: params, body: body };
  }

  // 逗号在 del(...) 等参数里是「多表达式」，这里把顶层逗号做成 stream 节点
  function parseExpr() { return parseStream(); }

  function parseStream() {
    var l = parsePipe();
    while (isP(',')) { next(); l = { t: 'stream', l: l, r: parsePipe() }; }
    return l;
  }

  function parsePipe() {
    var l = parseAs();
    if (isP('|')) { next(); return { t: 'pipe', l: l, r: parsePipe() }; }
    if (isP('|=')) { next(); return { t: 'update', lhs: l, rhs: parsePipe() }; }
    if (isP('=') || isP('?=')) { next(); return { t: 'assign', lhs: l, rhs: parsePipe() }; }
    return l;
  }

  // expr as $x | ...
  function parseAs() {
    var e = parseOr();
    if (isId('as')) {
      next();
      var v = next();
      if (v.k !== 'var') throw new Error('jq 语法: as 之后期待 $变量');
      eatP('|');
      return { t: 'as', src: e, name: v.v, body: parsePipe() };
    }
    return e;
  }

  function parseOr() {
    var l = parseAnd();
    while (isId('or')) { next(); l = { t: 'or', l: l, r: parseAnd() }; }
    return l;
  }

  function parseAnd() {
    var l = parseCmp();
    while (isId('and')) { next(); l = { t: 'and', l: l, r: parseCmp() }; }
    return l;
  }

  function parseCmp() {
    var l = parseAdd();
    var ops = ['==', '!=', '<=', '>=', '<', '>'];
    for (var i = 0; i < ops.length; i++) {
      if (isP(ops[i])) { var op = next().v; return { t: 'cmp', op: op, l: l, r: parseAdd() }; }
    }
    if (isP('//')) { next(); return { t: 'alt', l: l, r: parseAdd() }; }
    return l;
  }

  function parseAdd() {
    var l = parseMul();
    while (isP('+') || isP('-')) { var op = next().v; l = { t: 'arith', op: op, l: l, r: parseMul() }; }
    return l;
  }

  function parseMul() {
    var l = parsePostfix();
    while (isP('*') || isP('/')) { var op = next().v; l = { t: 'arith', op: op, l: l, r: parsePostfix() }; }
    return l;
  }

  function parsePostfix() {
    var base = parsePrimary();
    for (;;) {
      if (isP('.')) {
        next();
        var nm;
        if (peek().k === 'id') nm = next().v;
        else if (peek().k === 'str') nm = next().v;
        else { base = { t: 'field', base: base, name: null }; break; } // 裸 . 结尾
        base = { t: 'field', base: base, name: nm };
        continue;
      }
      if (isP('[')) {
        next();
        if (isP(']')) { next(); base = { t: 'iter', base: base }; continue; }
        var idx = parseExpr();
        eatP(']');
        base = { t: 'index', base: base, idx: idx };
        continue;
      }
      if (isP('?')) { next(); base = { t: 'opt', base: base }; continue; }
      break;
    }
    return base;
  }

  function parsePrimary() {
    var x = peek();

    // reduce EXPR as $x (INIT; UPDATE)
    if (isId('reduce')) {
      next();
      var rsrc = parsePostfix();
      eatId('as');
      var rv = next();
      if (rv.k !== 'var') throw new Error('jq 语法: reduce as 之后期待 $变量');
      eatP('(');
      var init = parsePipe();
      eatP(';');
      var upd = parsePipe();
      eatP(')');
      return { t: 'reduce', src: rsrc, name: rv.v, init: init, upd: upd };
    }

    // try expr catch handler
    if (isId('try')) {
      next();
      var body = parseOr();
      var handler = null;
      if (isId('catch')) { next(); handler = parseOr(); }
      return { t: 'try', body: body, handler: handler };
    }

    if (isP('..')) { next(); return { t: 'recurse' }; }

    if (isP('.')) {
      next();
      var pk = peek();
      if (pk.k === 'id' && JQ_KEYWORDS.indexOf(pk.v) < 0) {
        return { t: 'field', base: { t: 'id' }, name: next().v };
      }
      if (pk.k === 'str') {
        return { t: 'field', base: { t: 'id' }, name: next().v };
      }
      return { t: 'id' };
    }

    if (x.k === 'var') { next(); return { t: 'varref', name: x.v }; }
    if (x.k === 'num') { next(); return { t: 'lit', v: x.v }; }
    if (x.k === 'str') { next(); return { t: 'lit', v: x.v }; }

    if (isP('(')) {
      next();
      if (isP(')')) { next(); return { t: 'emptyfn' }; }
      var e = parseExpr();
      eatP(')');
      return e;
    }

    if (isP('[')) {
      next();
      if (isP(']')) { next(); return { t: 'lit', v: [] }; }
      var it = parseExpr();
      eatP(']');
      return { t: 'colllit', item: it };
    }

    if (isP('{')) {
      next();
      var fields = [];
      while (!isP('}')) {
        var kt = next();
        var key;
        if (kt.k === 'str' || kt.k === 'id') key = kt.v;
        else if (kt.k === 'num') key = String(kt.v);
        else if (kt.k === '(') { eatP(')'); throw new Error('jq: 动态键不支持'); }
        else throw new Error('jq 语法: 对象键非法 ' + JSON.stringify(kt));
        if (isP(':')) { next(); fields.push([key, parsePipe()]); }
        else { fields.push([key, { t: 'field', base: { t: 'id' }, name: key }]); }
        if (isP(',')) next();
      }
      eatP('}');
      return { t: 'objlit', fields: fields };
    }

    if (x.k === 'id') {
      var id = x.v;
      if (id === 'true') { next(); return { t: 'lit', v: true }; }
      if (id === 'false') { next(); return { t: 'lit', v: false }; }
      if (id === 'null') { next(); return { t: 'lit', v: null }; }
      if (id === 'empty') { next(); return { t: 'emptyfn' }; }

      if (id === 'if') {
        next();
        var cond = parseExpr();
        eatId('then');
        var th = parseExpr();
        var el = null;
        if (isId('elif')) el = parseElseChain();
        else if (isId('else')) { next(); el = parseExpr(); }
        eatId('end');
        return { t: 'if', c: cond, th: th, el: el };
      }

      if (JQ_KEYWORDS.indexOf(id) >= 0) throw new Error('jq 语法: 意外关键字 ' + id);

      next();
      var args = [];
      if (isP('(')) {
        next();
        while (!isP(')')) { args.push(parseExpr()); if (isP(';') || isP(',')) next(); }
        eatP(')');
      }
      return { t: 'call', name: id, args: args };
    }

    throw new Error('jq 语法: 意外 token ' + JSON.stringify(x));
  }

  function parseElseChain() {
    if (isId('elif')) {
      next();
      var c = parseExpr();
      eatId('then');
      var t = parseExpr();
      var tail = { t: 'if', c: c, th: t, el: null };
      if (isId('elif')) tail.el = parseElseChain();
      else if (isId('else')) { next(); tail.el = parseExpr(); }
      return tail;
    }
    return null;
  }

  var ast = parse();
  return { ast: ast, defs: DEFS };
}

/* ============================ 求值 ============================ */
function jqTruthy(v) { return !(v === false || v === null || v === JQ_EMPTY || v === undefined); }
function jqCopy(x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); }

function jqGetAt(root, path) {
  var cur = root;
  for (var i = 0; i < path.length; i++) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[path[i]];
  }
  return cur;
}

function jqSetAt(root, path, val) {
  if (!path.length) return val;
  var cur = root;
  for (var i = 0; i < path.length - 1; i++) {
    if (cur[path[i]] === undefined || cur[path[i]] === null) {
      cur[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
    }
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = val;
  return root;
}

/** 路径表达式 → 具体路径数组列表 */
function jqPaths(node, root, ev) {
  function rec(n, prefix) {
    if (n.t === 'id') return prefix.map(function (p) { return p.slice(); });
    if (n.t === 'opt') return rec(n.base, prefix);
    if (n.t === 'field') {
      if (n.name === null) return rec(n.base, prefix);
      return rec(n.base, prefix).map(function (p) { return p.concat([n.name]); });
    }
    if (n.t === 'index') {
      var iv = ev(n.idx, root);
      return rec(n.base, prefix).map(function (p) { return p.concat([iv]); });
    }
    if (n.t === 'iter') {
      var out = [];
      rec(n.base, prefix).forEach(function (p) {
        var v = jqGetAt(root, p);
        if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) out.push(p.concat([i])); }
        else if (v && typeof v === 'object') { Object.keys(v).forEach(function (k) { out.push(p.concat([k])); }); }
      });
      return out;
    }
    if (n.t === 'pipe') {
      return rec(n.l, prefix).filter(function (p) { return jqTruthy(ev(n.r, jqGetAt(root, p))); });
    }
    if (n.t === 'stream') {
      // del(A, B) 已在 call 里展开，这里兜底
      return rec(n.l, prefix).concat(rec(n.r, prefix));
    }
    if (n.t === 'call' && n.name === 'getpath') {
      var pv = ev(n.args[0], root);
      if (Array.isArray(pv)) return prefix.map(function (p) { return p.concat(pv); });
      return prefix;
    }
    throw new Error('jq: 不支持的路径表达式 ' + n.t + (n.name ? ':' + n.name : ''));
  }
  return rec(node, [[]]);
}

function jqDelPaths(root, paths) {
  var seen = {}, uniq = [];
  paths.forEach(function (p) {
    var k = JSON.stringify(p);
    if (!seen[k]) { seen[k] = 1; uniq.push(p); }
  });

  var groups = {};
  uniq.forEach(function (p) {
    if (!p.length) return;
    var parent = p.slice(0, -1);
    var pk = JSON.stringify(parent);
    if (!groups[pk]) groups[pk] = { parent: parent, keys: [] };
    groups[pk].keys.push(p[p.length - 1]);
  });

  Object.keys(groups).forEach(function (pk) {
    var g = groups[pk];
    var obj = jqGetAt(root, g.parent);
    if (obj === null || obj === undefined || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      g.keys.filter(function (k) { return typeof k === 'number'; })
        .sort(function (a, b) { return b - a; })
        .forEach(function (i) { if (i >= 0 && i < obj.length) obj.splice(i, 1); });
    } else {
      g.keys.forEach(function (k) { delete obj[k]; });
    }
  });
}

function jqWalk(v, fn, ev) {
  var x = v;
  if (Array.isArray(x)) {
    x = x.map(function (e) { return jqWalk(e, fn, ev); })
      .filter(function (e) { return e !== JQ_EMPTY; });
  } else if (x && typeof x === 'object') {
    var o = {};
    Object.keys(x).forEach(function (k) {
      var r = jqWalk(x[k], fn, ev);
      if (r !== JQ_EMPTY) o[k] = r;
    });
    x = o;
  }
  return ev(fn, x);
}

/**
 * @param env  { vars: {name: value}, fargs: {name: filterNode} }
 */
function jqEval(n, inp, env, ctx) {
  var ev = ctx.ev;
  var defs = ctx.defs;

  switch (n.t) {
    case 'id': return inp;
    case 'lit': return n.v;
    case 'emptyfn': return JQ_EMPTY;
    case 'varref': {
      if (env.vars && Object.prototype.hasOwnProperty.call(env.vars, n.name)) return env.vars[n.name];
      throw new Error('jq: 未定义变量 $' + n.name);
    }

    case 'field': {
      if (n.name === null) return ev(n.base, inp, env);
      var b = ev(n.base, inp, env);
      if (b === JQ_EMPTY || b === null || b === undefined) return null;
      if (typeof b !== 'object') return null;
      return Object.prototype.hasOwnProperty.call(b, n.name) ? b[n.name] : null;
    }
    case 'iter': {
      var arr = ev(n.base, inp, env);
      if (arr === JQ_EMPTY || arr === null || arr === undefined) return [];
      if (Array.isArray(arr)) return arr;
      if (typeof arr === 'object') return Object.keys(arr).map(function (k) { return arr[k]; });
      return [];
    }
    case 'index': {
      var b2 = ev(n.base, inp, env);
      var i2 = ev(n.idx, inp, env);
      if (b2 === null || b2 === undefined) return null;
      var r = b2[i2];
      return r === undefined ? null : r;
    }
    case 'opt': {
      try { var rr = ev(n.base, inp, env); return rr === undefined ? null : rr; } catch (e) { return null; }
    }
    case 'recurse': return inp;

    case 'colllit': {
      var got = ev(n.item, inp, env);
      if (got === JQ_EMPTY) return [];
      if (n.item.t === 'stream') return jqStream(n.item, inp, env, ctx);
      return [got];
    }
    case 'objlit': {
      var o = {};
      n.fields.forEach(function (f) { o[f[0]] = ev(f[1], inp, env); });
      return o;
    }

    case 'stream': {
      var vals = jqStream(n, inp, env, ctx);
      return vals.length === 1 ? vals[0] : vals;
    }

    case 'pipe': {
      var a = ev(n.l, inp, env);
      if (a === JQ_EMPTY) return JQ_EMPTY;
      return ev(n.r, a, env);
    }

    case 'as': {
      var v = ev(n.src, inp, env);
      var newEnv = { vars: Object.assign({}, env.vars), fargs: env.fargs };
      newEnv.vars[n.name] = v;
      return ev(n.body, inp, newEnv);
    }

    case 'try': {
      try {
        var tv = ev(n.body, inp, env);
        return tv;
      } catch (e) {
        if (!n.handler) return JQ_EMPTY;
        return ev(n.handler, String(e.message), env);
      }
    }

    case 'reduce': {
      var items = ev(n.src, inp, env);
      if (!Array.isArray(items)) items = items === JQ_EMPTY ? [] : [items];
      var acc = ev(n.init, inp, env);
      for (var ri = 0; ri < items.length; ri++) {
        var rEnv = { vars: Object.assign({}, env.vars), fargs: env.fargs };
        rEnv.vars[n.name] = items[ri];
        acc = ev(n.upd, acc, rEnv);
        if (acc === JQ_EMPTY) { acc = null; }
      }
      return acc;
    }

    case 'or': return jqTruthy(ev(n.l, inp, env)) || jqTruthy(ev(n.r, inp, env));
    case 'and': return jqTruthy(ev(n.l, inp, env)) && jqTruthy(ev(n.r, inp, env));
    case 'cmp': {
      var L = ev(n.l, inp, env), R = ev(n.r, inp, env);
      if (n.op === '==') return JSON.stringify(L) === JSON.stringify(R);
      if (n.op === '!=') return JSON.stringify(L) !== JSON.stringify(R);
      if (n.op === '<') return L < R;
      if (n.op === '>') return L > R;
      if (n.op === '<=') return L <= R;
      if (n.op === '>=') return L >= R;
      return false;
    }
    case 'arith': {
      var A = ev(n.l, inp, env), B = ev(n.r, inp, env);
      if (n.op === '+') {
        if (A === null || A === undefined) return B;
        if (B === null || B === undefined) return A;
        if (Array.isArray(A) && Array.isArray(B)) return A.concat(B);
        if (typeof A === 'object' && typeof B === 'object') {
          var m = {};
          Object.keys(A).forEach(function (k) { m[k] = A[k]; });
          Object.keys(B).forEach(function (k) { m[k] = B[k]; });
          return m;
        }
        return A + B;
      }
      if (n.op === '-') return A - B;
      if (n.op === '*') return A * B;
      if (n.op === '/') return A / B;
      return null;
    }
    case 'alt': { var q = ev(n.l, inp, env); return jqTruthy(q) ? q : ev(n.r, inp, env); }
    case 'if': return jqTruthy(ev(n.c, inp, env)) ? ev(n.th, inp, env) : (n.el ? ev(n.el, inp, env) : inp);

    case 'update': {
      var uroot = jqCopy(inp);
      var upaths = jqPaths(n.lhs, uroot, function (node, val) { return jqEval(node, val, env, ctx); });
      upaths.forEach(function (p) {
        if (!p.length) { uroot = ev(n.rhs, uroot, env); return; }
        var cur = jqGetAt(uroot, p);
        var nv = ev(n.rhs, cur, env);
        if (nv === JQ_EMPTY) jqDelPaths(uroot, [p]);
        else uroot = jqSetAt(uroot, p, nv);
      });
      return uroot;
    }
    case 'assign': {
      var aroot = jqCopy(inp);
      var val = ev(n.rhs, aroot, env);
      var apaths = jqPaths(n.lhs, aroot, function (node, val2) { return jqEval(node, val2, env, ctx); });
      apaths.forEach(function (p) {
        if (!p.length) { aroot = val; return; }
        aroot = jqSetAt(aroot, p, val);
      });
      return aroot;
    }

    case 'call': return jqCall(n, inp, env, ctx);
  }
  throw new Error('jq: 未知节点 ' + n.t);
}

/** 逗号流：返回数组（多值） */
function jqStream(n, inp, env, ctx) {
  var out = [];
  (function rec(node) {
    if (node.t === 'stream') { rec(node.l); rec(node.r); return; }
    var v = jqEval(node, inp, env, ctx);
    if (v !== JQ_EMPTY) out.push(v);
  })(n);
  return out;
}

function jqCall(n, inp, env, ctx) {
  var ev = ctx.ev, defs = ctx.defs;
  var nm = n.name, args = n.args;

  // 用户自定义函数
  if (defs[nm]) {
    var def = defs[nm];
    var newEnv = { vars: Object.assign({}, env.vars), fargs: Object.assign({}, env.fargs) };
    def.params.forEach(function (p, i) {
      var argNode = args[i];
      if (p.v) {
        // $参数：值参数，立即求值
        newEnv.vars[p.name] = ev(argNode, inp, env);
      } else {
        // 裸名参数：过滤器参数，延迟求值
        newEnv.fargs[p.name] = { node: argNode, env: env };
      }
    });
    return jqEval(def.body, inp, newEnv, ctx);
  }

  // 过滤器参数被当函数调用
  if (env.fargs && env.fargs[nm]) {
    var fa = env.fargs[nm];
    return jqEval(fa.node, inp, fa.env, ctx);
  }

  switch (nm) {
    case 'del': {
      var cp = jqCopy(inp);
      var all = [];
      args.forEach(function (a) { all = all.concat(jqPaths(a, cp, ev2)); });
      function ev2(node, val) { return jqEval(node, val, env, ctx); }
      jqDelPaths(cp, all);
      return cp;
    }
    case 'delpaths': {
      var cp2 = jqCopy(inp);
      var pl = ev(args[0], inp, env);
      jqDelPaths(cp2, Array.isArray(pl) ? pl : []);
      return cp2;
    }
    case 'getpath': {
      var gp = ev(args[0], inp, env);
      if (!Array.isArray(gp)) return null;
      var gv = jqGetAt(inp, gp);
      return gv === undefined ? null : gv;
    }
    case 'setpath': {
      var sp = ev(args[0], inp, env);
      var sv = ev(args[1], inp, env);
      var cp3 = jqCopy(inp);
      return jqSetAt(cp3, sp, sv);
    }
    case 'select': return jqTruthy(ev(args[0], inp, env)) ? inp : JQ_EMPTY;
    case 'map': {
      var src = Array.isArray(inp) ? inp
        : (inp && typeof inp === 'object' ? Object.keys(inp).map(function (k) { return inp[k]; }) : []);
      var out = [];
      src.forEach(function (v) {
        var r = ev(args[0], v, env);
        if (r !== JQ_EMPTY) out.push(r);
      });
      return out;
    }
    case 'map_values': {
      if (Array.isArray(inp)) {
        return inp.map(function (v) { var r = ev(args[0], v, env); return r === JQ_EMPTY ? null : r; });
      }
      var mo = {};
      Object.keys(inp || {}).forEach(function (k) {
        var r = ev(args[0], inp[k], env);
        if (r !== JQ_EMPTY) mo[k] = r;
      });
      return mo;
    }
    case 'with_entries': {
      var obj = inp || {}, res = {};
      Object.keys(obj).forEach(function (k) {
        var r = ev(args[0], { key: k, value: obj[k] }, env);
        if (r !== JQ_EMPTY && r && r.key !== undefined) res[r.key] = r.value;
      });
      return res;
    }
    case 'to_entries':
      return Object.keys(inp || {}).map(function (k) { return { key: k, value: inp[k] }; });
    case 'from_entries': {
      var fe = {};
      (inp || []).forEach(function (e) {
        var k = e.key !== undefined ? e.key : (e.name !== undefined ? e.name : e.Name);
        fe[k] = e.value !== undefined ? e.value : e.Value;
      });
      return fe;
    }
    case 'walk': return jqWalk(inp, args[0], function (fn, val) { return jqEval(fn, val, env, ctx); });

    case 'IN': {
      for (var m = 0; m < args.length; m++) {
        var want = ev(args[m], null, env);
        if (Array.isArray(want)) {
          if (want.some(function (w) { return JSON.stringify(w) === JSON.stringify(inp); })) return true;
        } else if (JSON.stringify(want) === JSON.stringify(inp)) return true;
      }
      return false;
    }
    case 'has': return !!(inp && Object.prototype.hasOwnProperty.call(inp, ev(args[0], inp, env)));
    case 'type':
      if (inp === null || inp === undefined) return 'null';
      if (Array.isArray(inp)) return 'array';
      if (typeof inp === 'object') return 'object';
      return typeof inp;
    case 'length':
      if (inp === null || inp === undefined) return 0;
      if (typeof inp === 'string') return inp.length;
      if (Array.isArray(inp)) return inp.length;
      if (typeof inp === 'object') return Object.keys(inp).length;
      return Math.abs(inp);
    case 'utf8bytelength': return Buffer ? Buffer.byteLength(String(inp), 'utf8') : String(inp).length;
    case 'keys':
      return Array.isArray(inp) ? inp.map(function (_, i) { return i; }) : Object.keys(inp || {});
    case 'keys_unsorted':
      return Array.isArray(inp) ? inp.map(function (_, i) { return i; }) : Object.keys(inp || {});
    case 'test': return new RegExp(String(ev(args[0], inp, env)), String(ev(args[1], inp, env) || '')).test(String(inp));
    case 'match': return new RegExp(String(ev(args[0], inp, env))).test(String(inp));
    case 'startswith': return String(inp).indexOf(String(ev(args[0], inp, env))) === 0;
    case 'endswith': {
      var s1 = String(inp), s2 = String(ev(args[0], inp, env));
      return s1.slice(s1.length - s2.length) === s2;
    }
    case 'tostring': return typeof inp === 'string' ? inp : JSON.stringify(inp);
    case 'tonumber': { var tn = Number(inp); if (isNaN(tn)) throw new Error('jq: tonumber 失败'); return tn; }
    case 'join': return (inp || []).join(String(ev(args[0], inp, env)));
    case 'split': return String(inp).split(String(ev(args[0], inp, env)));
    case 'splits': return String(inp).split(new RegExp(String(ev(args[0], inp, env))));
    case 'ascii_downcase': return String(inp).toLowerCase();
    case 'ascii_upcase': return String(inp).toUpperCase();
    case 'ltrimstr': { var ls = String(ev(args[0], inp, env)); var si = String(inp); return si.indexOf(ls) === 0 ? si.slice(ls.length) : si; }
    case 'rtrimstr': { var rs = String(ev(args[0], inp, env)); var sr = String(inp); return sr.slice(sr.length - rs.length) === rs ? sr.slice(0, sr.length - rs.length) : sr; }
    case 'reverse': return Array.isArray(inp) ? inp.slice().reverse() : String(inp).split('').reverse().join('');
    case 'flatten': {
      var fo = [];
      (function f(x) { (Array.isArray(x) ? x : [x]).forEach(function (y) { Array.isArray(y) ? f(y) : fo.push(y); }); })(inp);
      return fo;
    }
    case 'add': {
      if (!Array.isArray(inp) || !inp.length) return inp;
      var first = inp[0];
      if (Array.isArray(first)) return inp.reduce(function (s, v) { return s.concat(v); }, []);
      if (first !== null && typeof first === 'object') return inp.reduce(function (s, v) { return Object.assign({}, s, v); }, {});
      return inp.reduce(function (s, v) { return s + v; }, 0);
    }
    case 'first': return Array.isArray(inp) ? inp[0] : inp;
    case 'last': return Array.isArray(inp) ? inp[inp.length - 1] : inp;
    case 'nth': { var ni = ev(args[0], inp, env); return Array.isArray(inp) ? inp[ni] : null; }
    case 'empty': return JQ_EMPTY;
    case 'not': return !jqTruthy(inp);
    case 'values': return (inp === null || inp === undefined) ? JQ_EMPTY : inp;
    case 'arrays': return Array.isArray(inp) ? inp : JQ_EMPTY;
    case 'objects': return (inp && typeof inp === 'object' && !Array.isArray(inp)) ? inp : JQ_EMPTY;
    case 'strings': return typeof inp === 'string' ? inp : JQ_EMPTY;
    case 'numbers': return typeof inp === 'number' ? inp : JQ_EMPTY;
    case 'nulls': return inp === null ? inp : JQ_EMPTY;
    case 'booleans': return typeof inp === 'boolean' ? inp : JQ_EMPTY;
    case 'iterables': return (Array.isArray(inp) || (inp && typeof inp === 'object')) ? inp : JQ_EMPTY;
    case 'scalars': return (inp === null || typeof inp !== 'object') ? inp : JQ_EMPTY;
    case 'tojson': return JSON.stringify(inp);
    case 'fromjson': { try { return JSON.parse(inp); } catch (e) { throw new Error('jq: fromjson 失败'); } }
    case 'any': case 'all': {
      if (!args.length) {
        var av = Array.isArray(inp) ? inp : [];
        return nm === 'any' ? av.some(jqTruthy) : av.every(jqTruthy);
      }
      var arr2 = Array.isArray(inp) ? inp : [];
      var vals = arr2.map(function (v) { return jqTruthy(ev(args[0], v, env)); });
      return nm === 'any' ? vals.some(Boolean) : vals.every(Boolean);
    }
    case 'error': throw new Error('jq error() 被调用');
    case 'debug': return inp;
    case 'toarray': return Array.isArray(inp) ? inp : [inp];
    case 'ascii': return inp;
    case 'explode': return String(inp).split('').map(function (c) { return c.charCodeAt(0); });
    case 'implode': return (inp || []).map(function (c) { return String.fromCharCode(c); }).join('');
  }
  throw new Error('jq: 未实现的函数 ' + nm);
}

/**
 * 对外入口
 * @param {string} text  jq 表达式
 * @param {*} input      JSON 对象
 * @returns 处理结果；表达式返回 empty 时为 null
 */
function JQ(text, input) {
  var parsed = jqParse(text);
  var ctx = {
    defs: parsed.defs,
    ev: null,
  };
  ctx.ev = function (node, val, env) { return jqEval(node, val, env || { vars: {}, fargs: {} }, ctx); };
  var out = ctx.ev(parsed.ast, jqCopy(input), { vars: {}, fargs: {} });
  return out === JQ_EMPTY ? null : out;
}

return JQ;
})();
var JQ_SRC = {"https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Amap_remove_ads/kelee_updatable.jq":"# 高德运动 data.sportsGroupConfig / data.sportsRouteConfig\ndef on_path($p; $t; f):\n  if (try (getpath($p) | type == $t) catch false)\n  then getpath($p) |= f\n  else . end;\ndef keep: IN(\"enhanceIMQuestions\", \"platformCustomerCommonModule\", \"platformCustomerComplianceInfo\", \"evaluateVO\");\ndef shelf: if type == \"array\" then map(select(keep)) else . end;\ndef strip_group_banner:\n  (try fromjson catch null) as $o\n  | if (($o | type) == \"object\")\n    then (if ($o | has(\"group_banner\"))\n          then ($o | del(.group_banner) | tojson)\n          else . end)\n    else . end;\n\non_path([\"data\", \"sportsGroupConfig\", \"value\"]; \"string\"; strip_group_banner)\n| on_path([\"data\", \"sportsRouteConfig\", \"value\"]; \"string\"; strip_group_banner)\n\n# 搜索历史 - 推荐榜单、附近热词 data.his_input_tip\n| .data.his_input_tip.value |= (\n    . as $raw\n    | (if type == \"string\" then (try fromjson catch null) else null end) as $o\n    | (if ($o | type) == \"object\" then ($o | del(.channel_zhitiao) | tojson) else $raw end) as $s\n    | (try ($s | fromjson) catch empty) as $p\n    | if ($p | type) == \"object\"\n      then ($p | .his_recommend_bangdan = 0 | .nearby_hotword.search_detail = 0 | tojson)\n      else $s end\n  )\n\n# 导航结束广告位与运营按钮 data.navi_end\n| on_path([\"data\",\"navi_end\",\"value\"]; \"string\";\n    . as $raw\n    | (try ($raw | fromjson) catch null) as $inner\n    | (if ($inner | type) == \"object\" and ($inner | has(\"operator_btns\"))\n       then ($inner | del(.operator_btns) | tojson)\n       else $raw end))\n\n# 引擎渲染 data.engine_render\n| on_path([\"data\",\"engine_render\",\"value\"]; \"string\";\n    . as $raw\n    | (try ($raw | fromjson) catch null) as $inner\n    | (if ($inner | type) == \"object\"\n       then ($inner | del(.can_show_advert, .advert_note_num) | tojson)\n       else $raw end))\n\n# 详情页 - 商品货架、周边搜索优化、第二屏锚点不再指向货架 data.detail_config\n| .data.detail_config.value |= (\n      . as $raw\n    | (try {ok: fromjson} catch {failed: true}) as $p\n    | if ($p | has(\"failed\")) then empty\n      elif ($p.ok | type) == \"object\"\n      then ($p.ok\n            | del(.shelf_coupon_refresh)\n            | .isGoodsShelfPerfV2 = 0\n            | .NearbySearchOptimization = 0\n            | .poiDetailScreenCacheConfig.secondScreenAnchorModule = \"\"\n            | .poiDetailScreenCacheOtherConfig.secondScreenAnchorModule = \"\"\n            | tojson)\n      else $raw end\n  )\n\n# 开屏、抽奖、弹窗、积分兑换等 data.amap_basemap_config\n| .data.amap_basemap_config.value as $v\n| if ($v | type) == \"string\" and ($v | try fromjson catch null | type) == \"object\"\n  then .data.amap_basemap_config.value = (\n         $v | fromjson\n            | del(\n              .splash, .ai_splash, .ipSquare_window_video_config,\n              .usercenter_lottery_switch, .coins_lottery, .coins_wish,\n              .newYearLotteryTips, .mileage_coin_scene, .licheng_coin_mine_entry,\n              .member_grabbing, .vip_checkout_welfare_dialog_config, .task_poi_card_coupon_switch,\n              .jay_act, .pointExchangeCenter, .pointExchangeGoCommentUrl,\n              .batchCheckIn, .batchCheckIn_new, .fireworks,\n              .fireworkFeatureCodes, .setFireworksNightMode, .fireworks_click_change_night,\n              .\"2024greetingTofireworks\", .greeting_widget_switch, .newYearSystemScreenRecordListenSwitch,\n              .ugcActivityH5, .study_create_url, .asset_space_pilot,\n              .ipSquare_goods_tab_desc, .vip_member_config, .recently_activity,\n              .business_position, .carLogos, .voiceLogos,\n              .increase_product_name_account, .invite_poi_share_pic, .block_increase_product_detail_share_button,\n              .mainIcon, .mainBubble, .blueBar,\n              .presetWord, .homepage_tabguide, .suit_set_popup,\n              .pop_selection, .ipsqure_free_pop_hours, .desk_card_footprint_check_in,\n              .desk_card_searchtool, .arLayerDialogConfig, .geochoBackConfirmDialogConfig,\n              .followGuidePopupConfig, .growth_bubble_guide_config, .bottom_login_guide_config,\n              .frequent_location_login_guide_config, .login_guide_show_rules, .show_landmark_exploration_card,\n              .reachFrequency, .reachTaskFrequency, .msgbox_show_popwindow,\n              .aiqs_pull_up_guide, .new_aiqs_pull_up_guide, .full_screen_guide_video_config,\n              .ai_guideo_video_map, .feature_guide_switch, .geoechoGuideLottieConfig,\n              .level_page_slide, .level_page_tips, .garage_top_button,\n              .ThemeSquareSwiperCanJumpUrlList\n            )\n            | tojson\n       )\n  else . end\n\n# 导航 - 到达后自动探索、极限推荐条数、长途服务券、ETC 横幅、QQ 音乐推广等 data.navi_cloud\n| if (((try .data.navi_cloud.value catch null) | type) == \"string\")\n     and (((try (.data.navi_cloud.value | fromjson) catch null) | type) == \"object\")\n  then\n    .data.navi_cloud.value |= (\n        fromjson\n        | del(.long_trip_service_coupon,\n              .long_trip_service_coupon_enter,\n              .long_trip_service_coupon_links,\n              .QQMusicVipText,\n              .QQMusicMembershipVoice,\n              .ETCGuide,\n              .etc_banner,\n              .music_config,\n              .music_sdk_recommend_title,\n              .music_ai_guide_fatigue,\n              .music_ai_next_login_rate,\n              .music_source,\n              .DownloadQQplayerSDK,\n              .voicePlayground,\n              .route_search_Starbucks,\n              .Starbucksfinish,\n              .H5guidelottie,\n              .route_search_guide_lottie,\n              .via_result_bottomtext,\n              .planHomeGuideConfig,\n              .energy_add_plate_list,\n              .operation_consumer_bubble,\n              .bubble_priority,\n              .desk_card_commute,\n              .consumeAfterPopup_days,\n              .Rescue_popup_service,\n              .smart_drive_tips,\n              .city_drive_tips,\n              .BackCar,\n              .customized_navigation,\n              .TabRecommend,\n              .newTabRecommendSwitch,\n              .ExtremelyRecommendCount,\n              .tab_recommend_filter,\n              .tab_recommend_switch_third_schema,\n              .dropby_scroll,\n              .gas_path_bubble,\n              .carowner,\n              .operation_chat_add_group,\n              .noInternetCardSwitch)\n        | .end_auto_foot_explore = 0\n        | .ExtremelyRecommendCount = 0\n        | tojson\n      )\n  else\n    .data.navi_cloud.value |= (\n      if (fromjson? | type) == \"object\"\n      then\n        fromjson\n        | .end_auto_foot_explore = 0\n        | .ExtremelyRecommendCount = 0\n        | tojson\n      else . end\n    )\n  end\n\n# 打车 - 打车券、拼车 banner、工具箱营销、推荐终点、推荐点服务、顺风车途经点默认等 data.taxi\n| .data.taxi.value |= (\n    (try {parsed: fromjson} catch {failed: true}) as $probe\n    | if ($probe | has(\"failed\")) then empty\n      elif (($probe.parsed) | type) == \"object\" then\n        ($probe.parsed\n          | del(\n              .denghuo_ad, .banner_picture_url, .carpool_city, .carpool_intercity,\n              .intercity_index_page_header, .skin_show, .hq_112background,\n              .chauffeurBannerSort, .hitch_other_tab, .hitch_other_tab_v2,\n              .dache_toolbox_promo, .dache_toolbox_marketing, .dache_toolbox_remote,\n              .dache_toolbox_carpool, .dache_toolbox_chauffeur,\n              .PaymentOneClickLayerInfo, .s_reward_center_config,\n              .taxi_personal_virtual_gold_url, .student_url, .student_icon,\n              .student_title, .student_describe, .chauffeurTabKingToolConfig_left,\n              .chauffeurTabBubbleText, .discount_bubble, .coupon_traction_bubble_v3,\n              .intercity_entrance_tag, .\"long-dis_preferential\", .taxi_shortcut_manager,\n              .vip_88_guide_fatigue, .\"vip-h5\", .taxi_commercialization,\n              .isUseChauffeurNewMarketingSlot, .operation_module_render_new,\n              .retainPopupDiscount, .taxi_coupon_entry_new,\n              .thailandCouponRedirectAimap, .isChauffeurUseNewCouponCenter,\n              .chauffeurComboCouponSwitch, .couponNewStyleV730, .is_favorable_show,\n              .taxi_personal_virtual_gold, .taxi_personal_virtual_gold_title,\n              .student_entry, .unionvip_white_list, .premium_customer_card_config,\n              .chauffeurTabKingToolConfig_alternative,\n              .chauffeurTabKingToolConfig_right, .chauffeur_fatigue_config,\n              .hitch_101_popup_polling, .ChauffeurViaPoisConfig,\n              .driveDiversionCardHitchTab, .pinzhi_daoliu, .CancelRetentionTec,\n              .intercity_atmosphere_config, .carpool_waiting_config\n            )\n          | .recommend_point_optimization = 0\n          | .recommend_point_service_overview = 0\n          | .end_point_optimization = 0\n          | .hitch_way_point_nav_default = 0\n          | tojson\n        )\n      elif $probe.parsed == null then \"null\"\n      else . end\n  )\n\n# 兴趣点 data.poi_folder_modules\n| if ((try (.data.poi_folder_modules.value | type) catch null) == \"string\")\n  then\n    .data.poi_folder_modules.value |= (\n      . as $raw\n      | (try fromjson catch null) as $src\n      | if ($src | type) == \"object\" then\n          ($src\n           | (if (.folder_modules | type) == \"array\" then .folder_modules |= shelf else . end)\n           | (if (.newFolderModules | type) == \"array\" then .newFolderModules |= shelf else . end)\n          ) as $new\n          | if $new == $src then $raw else ($new | tojson) end\n        else $raw end\n    )\n  else . end\n\n# 收藏夹 - 周边图片 data.favorites_info\n| .data.favorites_info.value |= (if (fromjson? | type) == \"object\" then\n      (fromjson | .nearby_picture_on = 0 | .nearby_picture_distance = 0 | tojson) else . end)\n\n# 附近信息流 POI 卡片多图 data.container_isolation\n| .data.container_isolation.value |= (if (fromjson? | type) == \"object\" then\n      (fromjson | .nearby_feed_poi_card_v2_multi_img = 0 | tojson) else . end)\n\n# 附近推荐总开关 data.nore_rec\n| .data.nore_rec.value |= (if (fromjson? | type) == \"object\" then\n      (fromjson | .recommend = 0 | tojson) else . end)\n\n# 景区/机场到达后「找停车场 / 换乘摆渡车」推荐气泡 data.engine_eyrie\n| .data.engine_eyrie.value |= (if (fromjson? | type) == \"object\" then\n      (fromjson | del(.poi_area_bubble) | tojson) else . end)\n\n# 地图小程序引导教程 data.WIA\n| if ((try (\n      .data.WIA.value\n      | type\n    ) catch null) == \"string\")\nthen .data.WIA.value\n  |= (. as $raw\n      | (try fromjson catch null) as $o\n      | if ($o | type) == \"object\"\n          and ($o | has(\"orgGuideVideoConfig\"))\n        then ($o\n              | del(.orgGuideVideoConfig)\n              | tojson)\n        else $raw end)\nelse . end","https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Amap_remove_ads/kelee_search_poi_detail.jq":"def keep_skeleton:\n  IN(\n    \"baseInfo\",                    # 地点本体：名称/坐标/评分/标签/图标\n    \"poiDetailCommonConfig\",       # 详情页通用配置（含上滑引导文案）\n    \"navbarMore\",                  # 右上角更多菜单\n    \"backToTop\",                   # 回到顶部\n    \"poiDetailBottomBar\",          # 底部操作栏（导航/电话/收藏）\n    \"poiMapModule\",                # 地点在哪：地图与静态位置图\n    \"anchor\",                      # 页内锚点跳转\n    \"reSortContentAndSimilar\",     # 内容排序策略开关，本身不是内容\n    \"comprehensiveEditEntrance\",   # 编辑/纠错入口\n    \"functionZone\",                # 功能区（写评价/订座/预约）\n    \"poiTipBar\",                   # 顶部提示条：本店 IM 咨询入口\n    \"floatTelButton\",              # 悬浮电话按钮\n    \"footer_tel_button\",           # 吸底电话按钮\n    \"footer_retain_button\"         # 吸底留存按钮\n  );                                                            # end def keep_skeleton\n\n# ---------------------------------------------------------------------\n# ② 图集 / 评价 / UGC\n#    内容全部由本 POI 决定，换一个地点就全变。\n# ---------------------------------------------------------------------\ndef keep_ugc:\n  IN(\n    \"attractGalleryInfo\",          # 顶部图集\n    \"combineReviews\",              # 评价\n    \"evaluateVO\", \"reviews\",       # 评价数据\n    \"inviteReview\",                # 邀请评价\n    \"seriousPublicExperience\", \"societyPublicExperience\",\n    \"poiDetailRankUpCard\",         # 榜单/排名\n    \"travelGuideAndQa\",            # 旅行攻略与问答\n    \"poiDetailAQModule\",           # 详情页问答\n    \"AIStreetTips\",                # 扫街锦囊：AI 生成的地点提示\n    \"expertNote\",                  # 达人笔记\n    \"recommend_food\",              # 网友推荐菜：本店菜品\n    \"shopNews\",                    # 本店动态\n    \"mallNews\",                    # 本商场动态\n    \"shopBaseCase\"                 # 本店案例\n  );                                                            # end def keep_ugc\n\n# ---------------------------------------------------------------------\n# ③ 介绍与百科\n#    描述本地点本身。\n# ---------------------------------------------------------------------\ndef keep_intro:\n  IN(\n    \"wikiInfo\", \"wikiInfoBelow\",\n    \"poiDetailNote\", \"poiDetailWikiAndLOI\"\n  );                                                            # end def keep_intro\n\n# ---------------------------------------------------------------------\n# ④ 本地点专属数据\n#    换 POI 后内容全变，属于该地点独有的经营数据。\n# ---------------------------------------------------------------------\ndef keep_poi_data:\n  IN(\n    \"human_traffic\",               # 人流量\n    \"floorGuideGbf\",               # 楼层/商铺导览\n    \"houseEvaluationInfo\",         # 本楼盘测评\n    \"residentialOwnersVO\",         # 本小区业主信息\n    \"realtorRealStep\",             # 本楼盘成交步骤\n    \"houseOfficeInfo\", \"houseOfficeService\",\n    \"houseOfficeBrandIntroduction\", \"houseOfficeNotice\",\n    \"newHouseDetailInfo\", \"house_apart_info\",\n    \"scenic_mustplay\",             # 本景点必玩\n    \"hotelGraphicDetail\", \"homestayGraphicDetail\",\n    \"hotelFacilities\", \"hotelMustRead\",\n    \"shoppingMallEvent\"            # 本商场活动\n  );                                                            # end def keep_poi_data\n\n# ---------------------------------------------------------------------\n# ⑤ 本店服务与经营内容\n#    商家自己的服务、人员、课程、招聘、入口与自主渠道。\n# ---------------------------------------------------------------------\ndef keep_service:\n  IN(\n    \"enhanceIMQuestions\",          # 本店咨询引导问题\n    \"enhanceCustomerServicePoiModule\",   # 本店 AI 客服\n    \"aiAgentFooterBar\",            # 本店 AI 客服吸底条\n    \"imBottomGuide\",               # 本店 IM 引导\n    \"enhanceCustomerServiceFixedBottom\",\n    \"shopBasePerson\",              # 本店技师/顾问\n    \"shopServiceBffvo\",            # 本店服务\n    \"service_process\",             # 本店服务流程\n    \"shopCourseList\",              # 本店课程\n    \"poiDetailJobList\", \"jobRec\",  # 本店招聘\n    \"shop_vip_card\",               # 本店会员卡\n    \"shopStdActivity\",             # 本店活动\n    \"privateSphereChannel\",        # 本店私域渠道\n    \"kaShopService\", \"ka_not_enter\",   # KA 商家服务与状态提示\n    \"company1688Info\",             # 本店的 1688 店铺信息\n    \"thirdparty_info\",             # 本店第三方信息\n    \"expressEntryCard\",            # 快捷入口\n    \"poi_intercept\",               # 地点状态提示（停业/迁址等）\n    \"aiAgentEntry\", \"commonAiAgent\", \"poiCardAiAgentEntryV2\"   # AI 助手入口\n  );                                                            # end def keep_service\n\n# ---------------------------------------------------------------------\n# ⑥ 位置与指引\n#    通往本地点。\n# ---------------------------------------------------------------------\ndef keep_guide:\n  IN(\n    \"storeDirections\",             # 到店导航\n    \"shopFindWayGuide\"             # 找店指引\n  );                                                            # end def keep_guide\n\n# ---------------------------------------------------------------------\n# ⑦ 资质与合规\n#    本商家的营业执照、资质公示、政府信息。\n# ---------------------------------------------------------------------\ndef keep_compliance:\n  IN(\n    \"shopQualifications\", \"businessQualifications\",\n    \"legal_document\", \"home_legal_document\", \"rec_legal_document\",\n    \"business_scope\", \"governmentInformation\",\n    \"official_account\", \"merchantSettlement\", \"shop_settlement\"\n  );                                                            # end def keep_compliance\n\n# ---------------------------------------------------------------------\n# ⑧ 本地点自有预订\n#    票品、影票、房型、包间、场地、订座、预约，\n#    卖的都是本地点自己的库存，不是别处的商品或券。\n# ---------------------------------------------------------------------\ndef keep_booking:\n  IN(\n    \"scenic_ticket\",               # 本景点门票\n    \"movieBookingShelf\",           # 本影院影票\n    \"hotelRooms\",                  # 本酒店房型\n    \"ktvBookingShelf\",             # 本店包间\n    \"venueBookingShelfModule\",     # 本店场地\n    \"reserveShelf\",                # 本店预订\n    \"DinnerBottomBar\",             # 本店订座底部条\n    \"poiDetailAppointmentRegister\" # 到店预约登记\n  );                                                            # end def keep_booking\n\n# 汇总：命中任一组即视为本地点内容\ndef keep_module:\n  keep_skeleton or keep_ugc or keep_intro or keep_poi_data\n  or keep_service or keep_guide or keep_compliance or keep_booking;\n\n# 引用值判据：字符串必须命中保留清单\ndef keep_ref:\n  (type == \"string\") and keep_module;                          # end def keep_ref\n\n# 安全取子路径：任一层不是对象就得到 null，避免在数组/字符串上取键报错\ndef at($keys):\n  reduce $keys[] as $k (.; if type == \"object\" then .[$k] else null end);\n\n# ---------------------------------------------------------------------\n# 名字引用数组（regions 各区域、meta.half_hidden_modules）：\n# 只过滤字符串元素，非字符串元素原样保留，相对顺序不变。\n# 不能写成 map(select(keep_module))，那会把非字符串元素一并删掉。\n# ---------------------------------------------------------------------\ndef filter_refs:\n  if type == \"array\"\n  then map(select((type != \"string\") or keep_module))\n  else . end;                                                  # end def filter_refs\n\n# ---------------------------------------------------------------------\n# 锚点项：必须是对象、anchor 是数组、且至少一个目标是保留模块。\n# 判据用「是否在保留清单内」，不能用「当前批次是否已有数据」——\n# 目标模块的数据常在后续批次才到，首屏只下发位置。\n# ---------------------------------------------------------------------\ndef anchor_item_kept:\n  (type == \"object\")\n  and ((.anchor | type) == \"array\")\n  and any(.anchor[]; keep_ref);                                # end def anchor_item_kept\n\n# ---------------------------------------------------------------------\n# 上滑面板文案：必须是对象、modulesMap 是数组、且至少一个目标仍在\n# 保留清单内才整条保留；modulesMap 缺失或非数组时保持原样。\n# ---------------------------------------------------------------------\ndef panel_item_kept:\n  if (type == \"object\") and ((.modulesMap | type) == \"array\")\n  then any(.modulesMap[]; keep_ref)\n  else true end;                                               # end def panel_item_kept\n\n# =====================================================================\n# 主流程：对整条响应体做保留裁剪\n# =====================================================================\ndef trim_detail:\n\n  # 顶层守护：data 不是对象（缺失/null/字符串/数组）时原样返回\n  if (.data | type) == \"object\" then\n\n    # ① regions：全部区域按保留清单过滤，保留原相对顺序与区域键\n    (if (.data.regions | type) == \"object\" then\n       .data.regions |= with_entries(.value |= filter_refs)\n     else . end)\n\n    # ② modules：只留保留清单内的模块，命中的键值对整体不动\n    | (if (.data.modules | type) == \"object\" then\n         .data.modules |= with_entries(select(.key | keep_module))\n       else . end)\n\n    # ③ meta.half_hidden_modules：与主清单同步裁剪\n    | (if (at([\"data\", \"meta\", \"half_hidden_modules\"]) | type) == \"array\" then\n         .data.meta.half_hidden_modules |= filter_refs\n       else . end)\n\n    # ④ baseInfo.data.user：移除「用户自己的家/公司/实时周边」三个子块。\n    #    它们描述看页面的人，不是本地点，属内容归属问题而非广告判断。\n    | (if (at([\"data\", \"modules\", \"baseInfo\", \"data\", \"user\"]) | type) == \"object\" then\n         .data.modules.baseInfo.data.user |= del(.userLocRgeo, .homeInfo, .companyInfo)\n       else . end)\n\n    # ⑤ anchor.data.items：目标已不在保留清单内的锚点整项移除\n    | (if (at([\"data\", \"modules\", \"anchor\", \"data\", \"items\"]) | type) == \"array\" then\n         .data.modules.anchor.data.items |= map(select(anchor_item_kept))\n       else . end)\n\n    # ⑥ 上滑面板文案：去掉指向未保留模块的引导\n    | (if (at([\"data\", \"modules\", \"poiDetailCommonConfig\", \"data\",\n               \"swipeUpPanelConfig\", \"swipeUpPanelTextList\"]) | type) == \"array\" then\n         .data.modules.poiDetailCommonConfig.data.swipeUpPanelConfig\n           .swipeUpPanelTextList |= map(select(panel_item_kept))\n       else . end)\n\n  else . end;                                                  # end def trim_detail\n\ntrim_detail"};

var RULES = [{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/frogserver\\/aocs\\/updatable\\/1\\?","flags":"i","op":"json-delete","args":[["data.adStatementConfig","data.adCustomerRetainArchitecture","data.adImEntryConfig","data.adVenueConfig","data.adPerfSwitch","data.EndNaviC3AdCard","data.infoCpcReport","data.hotsaleConfig","data.marketing_resource_config","data.coupon_risk_asac","data.commonCouponSceneLog","data.sug_coupon_opt","data.giftEntryConfig","data.splashscreen","data.SplashScreenControl","data.splashview_config","data.feedback_banner","data.TrainOrderBanner","data.nearby_business_popup","data.shortcut_popup_frequency","data.tel_retention_popup","data.hotel_activity","data.taxi_activity","data.hotel_privilege","data.sportsActivityConfig","data.activity_qingke_contry_control","data.920bestwishes","data.custom_consultdata.widget_guide","data.free_ride","data.homepage_resource_config","data.home_message_guide","data.hotel_tipsicon","data.sur_bar","data.nearby_map_entry_guide","data.comment_info","data.small_biz_index","data.small_biz_fun","data.setpagesearch","data.wallet"]]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/frogserver\\/aocs\\/updatable\\/1\\?","flags":"i","op":"json-jq-file","args":["https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Amap_remove_ads/kelee_updatable.jq"]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/dsp\\/profile\\/index\\/nodefaasv3\\?","flags":"i","op":"json-jq","args":["del(.data.tipData, .data.wallet) | .data.cardList |= map(select(.dataKey == \"MineNewFootprintCard\" or .dataKey == \"MineNewBEntranceCardV4\")) | (.data.cardList[] | select(.dataKey == \"MineNewBEntranceCardV4\") | .content.entranceList_1) |= map(select(.id == 7 or .id == 8 or .id == 10 or .id == 17)) | (.data.cardList[] | select(.dataKey == \"MineNewBEntranceCardV4\") | .content.entranceList_2) |= map(select(.id == 32 or .id == 4 or .id == 9 or .id == 16 or .id == 14))"]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/scene\\/recommend\\?","flags":"i","op":"json-delete","args":[["$.data.shadingWords"]]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/scene\\/recommend\\?","flags":"i","op":"json-jq","args":[".data.toolsRecommend.data.default |= map(select(.id == 102 or .id == 103 or .id == 106 or .id == 151))"]},{"phase":"response","pattern":"^https:\\/\\/sns\\.amap\\.com\\/ws\\/opc\\/tools\\/list\\?","flags":"i","op":"json-jq","args":["(if (type == \"object\") and ((.data | type) == \"object\") and ((.data.category | type) == \"array\") then (.data.category[] | select(type == \"object\") | .tools | select(type == \"array\") | .[] | select(type == \"object\")) |= del(.tips) else . end) | (if (type == \"object\") and ((.data | type) == \"object\") and ((.data.category | type) == \"array\") then (.data.category[] | select(type == \"object\") | .tools | select(type == \"array\")) |= map(select(if type == \"object\" then (((.id | type) == \"string\" and .id == \"547\") or ((.id | type) == \"number\" and .id == 547)) | not else true end)) else . end)"]},{"phase":"response","pattern":"^https:\\/\\/info\\.amap\\.com\\/ws\\/c3frontend\\/af-search\\/search\\?","flags":"i","op":"json-jq","args":["if (try (.data.modules.quickLink.data.list | type) catch null) == \"array\" then .data.modules.quickLink.data.list |= map(if type == \"object\" and (.badge | type) == \"object\" and (.badge | has(\"text\")) then .badge.text = \"\" else . end) else . end"]},{"phase":"response","pattern":"^https:\\/\\/m5-zb\\.amap\\.com\\/ws\\/boss\\/car\\/order\\/content_info\\?","flags":"i","op":"json-delete","args":[["data.lubanData.skin","data.lubanData.kingToolBoxBubble","data.lubanData.popup"]]},{"phase":"response","pattern":"^https:\\/\\/m5-zb\\.amap\\.com\\/ws\\/boss\\/car\\/order\\/content_info\\?","flags":"i","op":"json-jq","args":["def on_path($p; $t; f): if (try (getpath($p) | type == $t) catch false) then getpath($p) |= f else . end; (on_path([\"data\",\"lubanData\",\"kingToolSort\",\"dataList\"]; \"array\"; map(if type == \"object\" then (if ((try (.biz | type) catch null) == \"object\" and (.biz | has(\"kingToolIdList\"))) then (.biz.kingToolIdList |= (if type == \"array\" then map(select(IN(\"dache_toolbox_GDIntercity\",\"dache_toolbox_hitch\",\"dache_toolbox_chauffeur\",\"dache_toolbox_quality\",\"dache_toolbox_charterCar\"))) else . end)) else . end) else . end))) | on_path([\"data\",\"lubanData\",\"kingToolBox\",\"dataList\"]; \"array\"; map(select(if type == \"object\" then ((try (.biz | type) catch null) == \"object\" and (try (.biz.id | IN(\"dache_toolbox_GDIntercity\",\"dache_toolbox_hitch\",\"dache_toolbox_chauffeur\",\"dache_toolbox_quality\",\"dache_toolbox_charterCar\")) catch false)) else false end)))"]},{"phase":"response","pattern":"^https:\\/\\/m5-zb\\.amap\\.com\\/ws\\/amap\\/hitch\\/passenger\\/content_info\\?","flags":"i","op":"json-delete","args":[["data.lubanData.banner"]]},{"phase":"response","pattern":"^https:\\/\\/center\\.amap\\.com\\/ws\\/amc\\/server\\/conv\\/raise_list\\?","flags":"i","op":"json-jq","args":["def on_path($p; $t; f): if (try (getpath($p) | type == $t) catch false) then getpath($p) |= f else . end; on_path([\"data\",\"dataList\"]; \"array\"; map(select(if type == \"object\" then (has(\"categoryId\") or ((.data | type) == \"object\" and .data.id == \"M_100007\")) else false end)))"]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/shield\\/scene\\/recommend\\?","flags":"i","op":"json-jq","args":["(if (try (.data.shadingWords.data.regions.content | type == \"array\") catch false) then .data.shadingWords.data.regions.content |= map(select(IN(\"quickLink\",\"history\",\"searchFind\"))) else . end) | (if (try (.data.shadingWords.data.modules | type == \"object\") catch false) then .data.shadingWords.data.modules |= with_entries(select(.key == \"searchFind\")) else . end)"]},{"phase":"response","pattern":"^https:\\/\\/info\\.amap\\.com\\/ws\\/shield\\/search_business\\/process\\/middleLayer\\/sug\\?","flags":"i","op":"json-jq","args":[".tip_list |= map(select(.tip.task_tag == \"common_content_general\" or .tip.task_tag == \"sp\"))"]},{"phase":"response","pattern":"^https:\\/\\/info\\.amap\\.com\\/ws\\/shield\\/search\\/poi\\/detail\\?","flags":"i","op":"json-delete","args":[["data.modules.combineReviews.data.write_comment.btnRightTag","data.modules.combineReviews.data.write_comment.title"]]},{"phase":"response","pattern":"^https:\\/\\/info\\.amap\\.com\\/ws\\/shield\\/search\\/poi\\/detail\\?","flags":"i","op":"json-jq-file","args":["https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Amap_remove_ads/kelee_search_poi_detail.jq"]},{"phase":"response","pattern":"^https:\\/\\/m5\\.amap\\.com\\/ws\\/smartui\\/near_recommend\\?","flags":"i","op":"json-delete","args":[["data.operation_activity"]]}];

var B64CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

function b64decode(s) {
  var out = '', i = 0;
  s = String(s).replace(/[^A-Za-z0-9+/=]/g, '');
  while (i < s.length) {
    var c1 = B64CHARS.indexOf(s.charAt(i++));
    var c2 = B64CHARS.indexOf(s.charAt(i++));
    var c3 = B64CHARS.indexOf(s.charAt(i++));
    var c4 = B64CHARS.indexOf(s.charAt(i++));
    if (c1 < 0 || c2 < 0) break;
    out += String.fromCharCode((c1 << 2) | (c2 >> 4));
    if (c3 >= 0 && c3 !== 64) out += String.fromCharCode(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0 && c4 !== 64) out += String.fromCharCode(((c3 & 3) << 6) | c4);
  }
  return out;
}

var GIF1PX = b64decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');

function toSegs(dotted) {
  return String(dotted)
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(function (x) { return x !== ''; });
}

function getPath(o, dotted) {
  var segs = toSegs(dotted), cur = o;
  for (var i = 0; i < segs.length; i++) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[segs[i]];
  }
  return cur;
}

function setPath(o, dotted, v) {
  var segs = toSegs(dotted);
  if (!segs.length) return;
  var cur = o;
  for (var i = 0; i < segs.length - 1; i++) {
    var k = segs[i];
    if (cur[k] === null || cur[k] === undefined || typeof cur[k] !== 'object') {
      cur[k] = /^\d+$/.test(segs[i + 1]) ? [] : {};
    }
    cur = cur[k];
  }
  cur[segs[segs.length - 1]] = v;
}

function delPath(o, dotted) {
  var segs = toSegs(dotted);
  if (!segs.length) return;
  var cur = o;
  for (var i = 0; i < segs.length - 1; i++) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return;
    cur = cur[segs[i]];
  }
  if (cur === null || cur === undefined || typeof cur !== 'object') return;
  var last = segs[segs.length - 1];
  if (Array.isArray(cur) && /^\d+$/.test(last)) cur.splice(Number(last), 1);
  else delete cur[last];
}

(function () {
  var url = $request.url;
  var isResp = typeof $response !== 'undefined' && $response !== null;
  var phase = isResp ? 'response' : 'request';

  var body = isResp ? ($response.body || '') : '';
  var status = isResp ? ($response.status || 200) : 0;
  var headers = {};
  var srcHeaders = isResp ? $response.headers : $request.headers;
  if (srcHeaders) { for (var hk in srcHeaders) headers[hk] = srcHeaders[hk]; }

  var jsonObj;
  var jsonDirty = false, bodyDirty = false, headersDirty = false;
  var statusDirty = false, urlDirty = false;

  /* 按声明顺序收集全部命中规则 —— 同一 URL 有多条时必须都执行 */
  var hits = [];
  for (var i = 0; i < RULES.length; i++) {
    var r = RULES[i];
    if (r.phase !== phase) continue;
    var mm = null;
    try { mm = new RegExp(r.pattern, r.flags || '').exec(url); }
    catch (e) { mm = null; }
    if (mm) hits.push({ r: r, m: mm });
  }

  if (!hits.length) { $done({}); return; }

  function parsed() {
    if (jsonObj !== undefined) return jsonObj;
    var o = null;
    if (typeof body === 'string' && body) {
      try { o = JSON.parse(body); } catch (e) { o = null; }
    }
    if (!o || typeof o !== 'object') o = null;
    jsonObj = o;
    return jsonObj;
  }

  function setBody(v) {
    body = v;
    bodyDirty = true;
    jsonObj = undefined;
    jsonDirty = false;
  }

  function emit() {
    if (jsonDirty) {
      if (jsonObj !== null && jsonObj !== undefined) { body = JSON.stringify(jsonObj); bodyDirty = true; }
      jsonDirty = false;
    }
    if (phase === 'response' && (statusDirty || headersDirty)) {
      $done({ response: { status: status, headers: headers, body: bodyDirty ? body : ($response.body || '') } });
      return;
    }
    if (phase === 'request' && (headersDirty || urlDirty)) {
      var o = {};
      if (headersDirty) o.headers = headers;
      if (urlDirty) o.url = url;
      $done(o);
      return;
    }
    if (bodyDirty) { $done({ body: body }); return; }
    $done({});
  }

  for (var h = 0; h < hits.length; h++) {
    var hit = hits[h].r;
    var m = hits[h].m;
    var a = hit.args || [];

    switch (hit.op) {

      /* ---- 假响应类：立即终止 ---- */
      case 'reject':
        $done({ response: { status: a[0] || 404, headers: { 'Content-Type': 'application/json' }, body: '{}' } });
        return;
      case 'reject-dict':
        $done({ response: { status: a[0] || 200, headers: { 'Content-Type': 'application/json' }, body: '{}' } });
        return;
      case 'reject-img':
        $done({ response: { status: a[0] || 200, headers: { 'Content-Type': 'image/gif' }, body: GIF1PX } });
        return;
      case 'reject-empty':
        $done({ response: { status: a[0] || 200, headers: {}, body: '' } });
        return;

      /* ---- 跳转 ---- */
      case 'redirect': {
        var code = a[0] || 307;
        var tgt = String(a[1] === undefined ? '' : a[1]).replace(/\$\{urlMatch\.(\d+)\}/g, function (_, n) {
          return m[Number(n)] || '';
        });
        $done({ response: { status: code, headers: { Location: tgt }, body: '' } });
        return;
      }
      case 'url-replace': {
        url = String(a[0] === undefined ? '' : a[0]).replace(/\$\{urlMatch\.(\d+)\}/g, function (_, n) {
          return m[Number(n)] || '';
        });
        urlDirty = true;
        break;
      }

      /* ---- JSON ---- */
      case 'json-delete': {
        var o1 = parsed();
        if (o1) {
          var list = Array.isArray(a[0]) ? a[0] : [a[0]];
          for (var d = 0; d < list.length; d++) delPath(o1, list[d]);
          jsonDirty = true;
        }
        break;
      }
      case 'json-replace':
      case 'json-set': {
        var o2 = parsed();
        if (o2) {
          var paths = a[0], vals = a[1];
          if (Array.isArray(paths)) {
            for (var p = 0; p < paths.length; p++) {
              setPath(o2, paths[p], Array.isArray(vals) ? vals[p] : vals);
            }
          } else if (paths !== undefined && paths !== null) {
            setPath(o2, paths, vals);
          }
          jsonDirty = true;
        }
        break;
      }
      case 'json-jq':
      case 'json-jq-file': {
        var o3 = parsed();
        if (!o3) break;
        var expr = hit.op === 'json-jq' ? String(a[0] === undefined ? '' : a[0]) : JQ_SRC[String(a[0])];
        if (!expr) break;
        try {
          var res = JQ(expr, o3);
          if (res === undefined) break;
          jsonObj = res;
          jsonDirty = true;
        } catch (e) { /* 表达式不支持 → 原样放行 */ }
        break;
      }

      /* ---- body ---- */
      case 'body-mock': {
        var kind = a[0], val = a[1], st = a[2], isB64 = a[3];
        var out;
        if (isB64 === true || kind === 'base64') out = b64decode(String(val === undefined ? '' : val));
        else out = typeof val === 'string' ? val : JSON.stringify(val);
        setBody(out);
        if (typeof st === 'number' && st > 0) { status = st; statusDirty = true; }
        if (isB64 === true || kind === 'base64') { headers['Content-Type'] = 'application/octet-stream'; headersDirty = true; }
        break;
      }
      case 'body-replace': {
        var pat = a[0], rep = a[1];
        rep = rep === undefined || rep === null ? '' : String(rep);
        var nb;
        if (body) {
          try { nb = body.replace(new RegExp(String(pat), 'g'), rep); }
          catch (e) { nb = body.split(String(pat)).join(rep); }
        } else { nb = body; }
        setBody(nb);
        break;
      }

      /* ---- header ---- */
      case 'header-add': {
        if (a[0] !== undefined) { headers[String(a[0])] = String(a[1] === undefined ? '' : a[1]); headersDirty = true; }
        break;
      }
      case 'header-replace': {
        var hn = String(a[0]);
        if (Object.prototype.hasOwnProperty.call(headers, hn)) {
          try { headers[hn] = String(headers[hn]).replace(new RegExp(String(a[1]), 'g'), String(a[2] === undefined ? '' : a[2])); }
          catch (e) { /* 正则非法 → 不动 */ }
          headersDirty = true;
        }
        break;
      }
    }
  }

  emit();
})();
