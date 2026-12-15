/* 由 clash-modules 自动生成 — keli-adfilter request
 * 上游 Loon 插件机械改写，请勿手改。
 * 重新生成: https://github.com/ran2360/clash-modules  →  convert.js
 */

var JQ_SRC = {};

var RULES = [{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/homepage_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/sleep_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/sport_summary_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/sport_training_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/step_detail_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/api-mifit\\.huami\\.com\\/discovery\\/mi\\/discovery\\/training_video_ad\\?","flags":"i","op":"reject-img","args":[200]},{"phase":"request","pattern":"^https:\\/\\/m\\.qianbao\\.qq\\.com\\/services\\/walletHome\\/getQQshopData\\?","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/m\\.qianbao\\.qq\\.com\\/services\\/walletHome\\/getGameData\\?","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/m\\.qianbao\\.qq\\.com\\/services\\/walletHome\\/getFootData\\?","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/hfapp-service\\.qweather\\.net\\/v2\\.0\\/app\\/ad\\/list\\?","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/dict\\.youdao\\.com\\/course\\/tab\\/translateTab","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/dict\\.youdao\\.com\\/homepage\\/tile","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/api-overmind\\.youdao\\.com\\/openapi\\/get\\/luna\\/dict\\/dict-mobile\\/prod\\/dictCommonConfig","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/cdke\\.youdao\\.com\\/course3\\/recommend\\/dict\\/startup","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/dict\\.youdao\\.com\\/commonsearch","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/dict\\.youdao\\.com\\/vip\\/activity\\/couponinfo","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/dict\\.youdao\\.com\\/dictusertask\\/system","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/mob\\.mddcloud\\.com\\.cn\\/adApi\\/advert\\/(first|third)part\\/advertList","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^http?:\\/\\/sfo\\.mddcloud\\.com\\.cn\\/api\\/v2\\/sfo\\/popup_displays?","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https?:\\/\\/conf-darwin\\.xycdn\\.com","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/gw\\.chuangkit\\.com\\/team\\/app\\/common\\/ad\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/qiye\\.gaoding\\.com\\/api\\/v3\\/oc\\/v2\\/delivery-pits\\/ios-splash\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/p0\\.pipi\\.cn\\/(adAdmin|mediaplus\\/maoyantong_ads_fe)\\/\\w+\\.jpg\\?imageMogr2\\/quality\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/p0\\.pipi\\.cn\\/(adAdmin|mediaplus\\/maoyantong_ads_fe)\\/\\w+\\.(jpg|png)\\?imageMogr2\\/thumbnail\\/(860x0|!165x165|!1049x1169)","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/api\\.zcool\\.com\\.cn\\/v\\d\\.\\d\\.\\d\\/common\\/open-screen","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/shealthyapi\\.senssun\\.com\\/v1\\/app\\/banner\\/findByType\\?type=bottom$","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/lanfanapp\\.com\\/api\\/v1\\/ads\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/client-api-v2\\.oray\\.com\\/materials\\/SLCC_IOS_STARTUP","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/client-api-v2\\.oray\\.com\\/materials\\/SLCC_IOS_DEVICE","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/client-api-v2\\.oray\\.com\\/materials\\/SUNLOGIN_CLIENT_IOS_PROMOTION","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/api\\.flydigi\\.com\\/android\\/v2\\/ad","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/api\\.xiangji\\.qq\\.com\\/splash$","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/cdn\\.cmgadx\\.com\\/sdk\\/pool\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/qadx\\.qinlinad\\.com\\/ad\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/watch\\.iot\\.mi\\.com\\/cgi-op\\/api\\/v1\\/watch\\/health\\/resource\\?business=MI_WATCH_SPORT","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/watch\\.iot\\.mi\\.com\\/cgi-op\\/api\\/v1\\/watch\\/health\\/resource\\?business=MI_HEALTH_DEVICE_TAB_PAGE","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/acs\\.m\\.taobao\\.com\\/gw\\/mtop\\.film\\.mtopadvertiseapi\\.queryloadingbanner\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/acs\\.m\\.taobao\\.com\\/gw\\/mtop\\.film\\.life\\.popup\\.get\\/","flags":"i","op":"reject-dict","args":[200]},{"phase":"request","pattern":"^https:\\/\\/d\\.socdm\\.com\\/adsv\\/","flags":"i","op":"reject-dict","args":[200]}];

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
