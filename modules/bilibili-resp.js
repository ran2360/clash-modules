/* 由 clash-modules 自动生成 — bilibili response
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
var JQ_SRC = {"https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Bilibili_remove_ads/kelee_tab_Bilibili_remove_ads.jq":".data.tab = [\n    {\n        pos: 1,\n        id: 477,\n        name: \"推荐\",\n        tab_id: \"推荐tab\",\n        uri: \"bilibili://pegasus/promo\",\n        default_selected: 1\n    },\n    {\n        pos: 2,\n        id: 478,\n        name: \"热门\",\n        tab_id: \"热门tab\",\n        uri: \"bilibili://pegasus/hottopic\"\n    },\n    {\n        pos: 3,\n        id: 545,\n        name: \"动画\",\n        tab_id: \"bangumi\",\n        uri: \"bilibili://pgc/home\"\n    },\n    {\n        pos: 4,\n        id: 151,\n        name: \"影视\",\n        tab_id: \"film\",\n        uri: \"bilibili://pgc/cinema-tab\"\n    },\n    {\n        pos: 5,\n        id: 731,\n        name: \"直播\",\n        tab_id: \"直播tab\",\n        uri: \"bilibili://live/home\"\n    }\n] | \n.data.top = [\n    {\n        pos: 1,\n        id: 176,\n        name: \"消息\",\n        tab_id: \"消息Top\",\n        uri: \"bilibili://link/im_home\",\n        icon: \"http://i0.hdslb.com/bfs/archive/d43047538e72c9ed8fd8e4e34415fbe3a4f632cb.png\"\n    }\n] | \n.data.bottom = [\n    {\n        pos: 1,\n        id: 177,\n        name: \"首页\",\n        tab_id: \"home\",\n        uri: \"bilibili://main/home/\",\n        icon: \"http://i0.hdslb.com/bfs/archive/63d7ee88d471786c1af45af86e8cb7f607edf91b.png\",\n        icon_selected: \"http://i0.hdslb.com/bfs/archive/e5106aa688dc729e7f0eafcbb80317feb54a43bd.png\"\n    },\n    {\n        pos: 2,\n        id: 179,\n        name: \"动态\",\n        tab_id: \"dynamic\",\n        uri: \"bilibili://following/home/\",\n        icon: \"http://i0.hdslb.com/bfs/archive/86dfbe5fa32f11a8588b9ae0fccb77d3c27cedf6.png\",\n        icon_selected: \"http://i0.hdslb.com/bfs/archive/25b658e1f6b6da57eecba328556101dbdcb4b53f.png\"\n    },\n    {\n        pos: 5,\n        id: 181,\n        name: \"我的\",\n        tab_id: \"我的Bottom\",\n        uri: \"bilibili://user_center/\",\n        icon: \"http://i0.hdslb.com/bfs/archive/4b0b2c49ffeb4f0c2e6a4cceebeef0aab1c53fe1.png\",\n        icon_selected: \"http://i0.hdslb.com/bfs/archive/a54a8009116cb896e64ef14dcf50e5cade401e00.png\"\n    }\n]\n\n","https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Bilibili_remove_ads/kelee_mine_Bilibili_remove_ads.jq":".data |= (\n    del(.answer, .live_tip, .vip_section, .vip_section_v2, .modular_vip_section) | \n    .vip_type = 2 | \n    .vip |= if . != null and .status == 0 \n        then . + { status: 1, type: 2, due_date: 9005270400000, role: 15 }\n        else . \n    end | \n    if .sections_v2 then .sections_v2 = \n        [\n            {\n                \"items\": [\n                    {\n                        \"id\": 396,\n                        \"title\": \"离线缓存\",\n                        \"uri\": \"bilibili://user_center/download\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/5fc84565ab73e716d20cd2f65e0e1de9495d56f8.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 397,\n                        \"title\": \"历史记录\",\n                        \"uri\": \"bilibili://user_center/history\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/8385323c6acde52e9cd52514ae13c8b9481c1a16.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 3072,\n                        \"title\": \"我的收藏\",\n                        \"uri\": \"bilibili://user_center/favourite?version=2\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/d79b19d983067a1b91614e830a7100c05204a821.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 2830,\n                        \"title\": \"稍后再看\",\n                        \"uri\": \"bilibili://user_center/watch_later_v2\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/63bb768caa02a68cb566a838f6f2415f0d1d02d6.png\",\n                        \"need_login\": 1,\n                        \"common_op_item\": {}\n                    }\n                ],\n                \"style\": 1,\n                \"button\": {}\n            },\n            {\n                \"title\": \"推荐服务\",\n                \"items\": [\n                    {\n                        \"id\": 402,\n                        \"title\": \"个性装扮\",\n                        \"uri\": \"https://www.bilibili.com/h5/mall/home?navhide=1&f_source=shop&from=myservice\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/0bcad10661b50f583969b5a188c12e5f0731628c.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 622,\n                        \"title\": \"会员购\",\n                        \"uri\": \"bilibili://mall/home\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/19c794f01def1a267b894be84427d6a8f67081a9.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 404,\n                        \"title\": \"我的钱包\",\n                        \"uri\": \"bilibili://bilipay/mine_wallet\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/f416634e361824e74a855332b6ff14e2e7c2e082.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 406,\n                        \"title\": \"我的直播\",\n                        \"uri\": \"bilibili://user_center/live_center\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/1db5791746a0112890b77a0236baf263d71ecb27.png\",\n                        \"common_op_item\": {},\n                    }\n                ],\n                \"style\": 1,\n                \"button\": {}\n            },\n            {\n                \"title\": \"更多服务\",\n                \"items\": [\n                    {\n                        \"id\": 407,\n                        \"title\": \"联系客服\",\n                        \"uri\": \"bilibili://user_center/feedback\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/7ca840cf1d887a45ee1ef441ab57845bf26ef5fa.png\",\n                        \"common_op_item\": {}\n                    },\n                    {\n                        \"id\": 410,\n                        \"title\": \"设置\",\n                        \"uri\": \"bilibili://user_center/setting\",\n                        \"icon\": \"http://i0.hdslb.com/bfs/archive/e932404f2ee62e075a772920019e9fbdb4b5656a.png\",\n                        \"common_op_item\": {}\n                    }\n                ],\n                \"style\": 2,\n                \"button\": {}\n            }\n        ]\n    end | \n    if .ipad_sections then .ipad_sections = \n        [\n            {\n                \"id\": 747,\n                \"title\": \"离线缓存\",\n                \"uri\": \"bilibili://user_center/download\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/9bd72251f7366c491cfe78818d453455473a9678.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            },\n            {\n                \"id\": 748,\n                \"title\": \"历史记录\",\n                \"uri\": \"bilibili://user_center/history\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/83862e10685f34e16a10cfe1f89dbd7b2884d272.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            },\n            {\n                \"id\": 749,\n                \"title\": \"我的收藏\",\n                \"uri\": \"bilibili://user_center/favourite\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/6ae7eff6af627590fc4ed80c905e9e0a6f0e8188.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            },\n            {\n                \"id\": 750,\n                \"title\": \"稍后再看\",\n                \"uri\": \"bilibili://user_center/watch_later\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/928ba9f559b02129e51993efc8afe95014edec94.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            }\n        ] \n    end | \n    if .ipad_upper_sections then .ipad_upper_sections = \n        [\n            {\n                \"id\": 752,\n                \"title\": \"创作首页\",\n                \"uri\": \"/uper/homevc\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/d20dfed3b403c895506b1c92ecd5874abb700c01.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            }\n        ] \n    end | \n    if .ipad_recommend_sections then .ipad_recommend_sections = \n        [\n            {\n                \"id\": 755,\n                \"title\": \"我的关注\",\n                \"uri\": \"bilibili://user_center/myfollows\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/fdd7f676030c6996d36763a078442a210fc5a8c0.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            },\n            {\n                \"id\": 756,\n                \"title\": \"我的消息\",\n                \"uri\": \"bilibili://link/im_home\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/e1471740130a08a48b02a4ab29ed9d5f2281e3bf.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            }\n        ] \n    end | \n    if .ipad_more_sections then .ipad_more_sections = \n        [\n            {\n                \"id\": 763,\n                \"title\": \"我的客服\",\n                \"uri\": \"bilibili://user_center/feedback\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/7801a6180fb67cf5f8ee05a66a4668e49fb38788.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            },\n            {\n                \"id\": 764,\n                \"title\": \"设置\",\n                \"uri\": \"bilibili://user_center/setting\",\n                \"icon\": \"http://i0.hdslb.com/bfs/feed-admin/34e8faea00b3dd78977266b58d77398b0ac9410b.png\",\n                \"mng_resource\": { \"icon_id\": 0, \"icon\": \"\" }\n            }\n        ] \n    end \n)"};

var RULES = [{"phase":"response","pattern":"^https:\\/\\/api\\.bilibili\\.com\\/x\\/pd-proxy\\/tracker\\?","flags":"i","op":"json-jq","args":[".data[][]?=\"stun.chat.bilibili.com:3478\""]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/splash\\/(show|event\\/list2)\\?","flags":"i","op":"json-jq","args":[".data |= with_entries(if .key | IN(\"show\", \"event_list\") then .value = [] else . end)"]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/splash\\/list\\?","flags":"i","op":"body-mock","args":["text","{\"code\":0,\"message\":\"OK\",\"ttl\":1,\"data\":{\"max_time\":0,\"min_interval\":31536000,\"pull_interval\":31536000,\"keep_ids\":[],\"show\":[],\"list\":[{}],\"splash_request_id\":\"\"}}",200,false]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/resource\\/show\\/tab\\/v2\\?","flags":"i","op":"json-jq-file","args":["https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Bilibili_remove_ads/kelee_tab_Bilibili_remove_ads.jq"]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/feed\\/index\\?","flags":"i","op":"json-jq","args":["if .data.items then .data.items |= map(select((.banner_item == null) and (.ad_info == null) and (.card_goto == \"av\") and (.card_type | IN(\"small_cover_v2\", \"large_cover_single_v9\", \"large_cover_v1\")))) end"]},{"phase":"response","pattern":"^https:\\/\\/api\\.bilibili\\.com\\/pgc\\/activity\\/deliver\\/material\\/receive\\?","flags":"i","op":"body-mock","args":["text","{\"code\":0,\"data\":{\"closeType\":\"close_win\",\"container\":[],\"showTime\":\"\"},\"message\":\"success\"}",200,false]},{"phase":"response","pattern":"^https:\\/\\/api\\.bilibili\\.com\\/pgc\\/view\\/v2\\/app\\/season\\?","flags":"i","op":"json-jq","args":["del(.data.payment)"]},{"phase":"response","pattern":"^https:\\/\\/api\\.bilibili\\.com\\/pgc\\/page\\/channel\\?","flags":"i","op":"json-jq","args":[".data.modules |= map(select(.type != \"TIP\") | if .type == \"BANNER\" then .module_data.items |= map(select(.url | startswith(\"https://www.bilibili.com/blackboard/era/\") | not)) else . end)"]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/feed\\/index\\/story\\?","flags":"i","op":"json-jq","args":["if .data.items then .data.items |= map(select((.ad_info == null) and (.card_goto | IN(\"vertical_ad_av\", \"vertical_ad_live\", \"vertical_ad_picture\") | not)) | del(.story_cart_icon, .free_flow_toast, .image_infos, .course_info, .game_info)) end"]},{"phase":"response","pattern":"^https:\\/\\/ap[ip]\\.bilibili\\.com\\/x\\/(resource\\/(top\\/activity|patch\\/tab(\\/v2)?)|v2\\/search\\/square|vip\\/ads\\/materials)\\?","flags":"i","op":"body-mock","args":["text","{\"code\":-404,\"message\":\"-404\",\"ttl\":1,\"data\":null}",200,false]},{"phase":"response","pattern":"^https:\\/\\/api\\.live\\.bilibili\\.com\\/xlive\\/open-interface\\/v2\\/tracker\\/conf\\?","flags":"i","op":"json-jq","args":[".data.domains=[\"wss://tracker.chat.bilibili.com\"]"]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/resource\\/show\\/skin\\?","flags":"i","op":"json-delete","args":[["data.common_equip"]]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/account\\/mine(\\/ipad)?\\?","flags":"i","op":"json-jq-file","args":["https://github.com/ifflagged/Romeo/raw/main/Modules/JavaScript/Kelee/Bilibili_remove_ads/kelee_mine_Bilibili_remove_ads.jq"]},{"phase":"response","pattern":"^https:\\/\\/app\\.bilibili\\.com\\/x\\/v2\\/account\\/myinfo\\?","flags":"i","op":"json-jq","args":[".data.vip |= if . != null and .status == 0 then . + { status: 1, type: 2, due_date: 9005270400000, role: 15 } else . end"]},{"phase":"response","pattern":"^https:\\/\\/grpc\\.biliapi\\.net\\/bilibili\\.app\\.interface\\.v1\\.Teenagers\\/ModeStatus$","flags":"i","op":"body-mock","args":["text","AAAAABMKEQgCEgl0ZWVuYWdlcnMgAioA",200,true]},{"phase":"response","pattern":"^https:\\/\\/grpc\\.biliapi\\.net\\/bilibili\\.app\\.interface\\.v1\\.Search\\/DefaultWords$","flags":"i","op":"body-mock","args":["text","AAAAACEaHeaQnOe0ouinhumikeOAgeeVquWJp+aIlnVw5Li7KAE=",200,true]},{"phase":"response","pattern":"^https:\\/\\/grpc\\.biliapi\\.net\\/bilibili\\.app\\.(view\\.v1\\.View\\/TFInfo|viewunite\\.v1\\.View\\/(PlayPause|ViewEndPage))$","flags":"i","op":"body-mock","args":["text","AAAAAAA=",200,true]},{"phase":"response","pattern":"^https:\\/\\/grpc\\.biliapi\\.net\\/bilibili\\.app\\.(interface\\.v1\\.(Teenagers\\/ModeStatus|Search\\/DefaultWords)|view\\.v1\\.View\\/TFInfo|viewunite\\.v1\\.View\\/(PlayPause|ViewEndPage))$","flags":"i","op":"header-add","args":["grpc-status","0"]}];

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
