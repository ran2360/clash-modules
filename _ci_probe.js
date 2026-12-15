// 诊断 kelee.one 403 的真实原因（修正版）
const https = require('https');

const TARGET = 'https://kelee.one/Tool/Loon/Lpx/MeetYou_remove_ads.lpx';

function get(headers) {
  return new Promise(res => {
    const u = new URL(TARGET);
    const r = https.request({
      host: u.hostname, path: u.pathname + u.search, method: 'GET',
      headers, timeout: 20000,
    }, resp => {
      const ch = [];
      resp.on('data', c => ch.push(c));
      resp.on('end', () => {
        const b = Buffer.concat(ch);
        res({
          s: resp.statusCode, n: b.length,
          cf: resp.headers['cf-ray'], srv: resp.headers.server,
          head: b.toString('utf8').slice(0, 80).replace(/\s+/g, ' '),
        });
      });
    });
    r.on('error', e => res({ s: 0, err: e.message }));
    r.on('timeout', () => { r.destroy(); res({ s: 0, err: 'timeout' }); });
    r.end();
  });
}

function getUrl(url) {
  return new Promise(res => {
    https.get(url, { timeout: 15000 }, resp => {
      let d = ''; resp.on('data', c => d += c); resp.on('end', () => res(d.trim()));
    }).on('error', () => res('?')).on('timeout', function () { this.destroy(); res('?'); });
  });
}

(async () => {
  console.log('node', process.version);

  const cases = [
    ['clash.meta UA', { 'User-Agent': 'clash.meta/1.19.34' }],
    ['clash.meta + Accept */*', { 'User-Agent': 'clash.meta/1.19.34', Accept: '*/*' }],
    ['clash.meta + Accept-Language', { 'User-Agent': 'clash.meta/1.19.34', Accept: '*/*', 'Accept-Language': 'zh-CN,zh;q=0.9' }],
    ['clash.meta + Referer', { 'User-Agent': 'clash.meta/1.19.34', Referer: 'https://kelee.one/' }],
    ['clash.meta + 全套浏览器头', {
      'User-Agent': 'clash.meta/1.19.34',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Sec-Ch-Ua': '"Chromium";v="131", "Not_A Brand";v="24"',
      'Sec-Ch-Ua-Mobile': '?0',
      'Sec-Ch-Ua-Platform': '"Windows"',
      'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none', 'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
      Referer: 'https://kelee.one/Tool/Loon/Main',
    }],
    ['纯浏览器 UA + 全套头', {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      Referer: 'https://kelee.one/Tool/Loon/Main',
      'Upgrade-Insecure-Requests': '1',
    }],
  ];

  for (const [label, h] of cases) {
    const r = await get(h);
    console.log(`${String(r.s).padEnd(4)} ${label.padEnd(28)} len=${String(r.n || 0).padEnd(5)} ${r.err || ''}`);
    if (r.s !== 200 && r.head) console.log('     head: ' + r.head);
  }

  console.log('\n出口 IP:', await getUrl('https://api.ipify.org'));
  console.log('出口 IP 详情:', await getUrl('https://ipinfo.io/json'));
})();
