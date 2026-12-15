/**
 * 插件清单 —— 改这里就能增减
 *
 * slug      : 输出文件名，也是模块标识，别随便改
 * sources   : 上游 Loon 插件地址，按顺序尝试（第 1 个失败就用第 2 个）
 *             第一顺位指向 GitHub 镜像，因为 kelee.one 对 GitHub Actions
 *             的海外机房 IP 做了 Cloudflare 挑战（一律 403）。
 * policy    : 规则命中的动作，默认 REJECT；要放行的填 DIRECT
 * note      : 附加到模块描述后面
 */
const K = 'https://kelee.one/Tool/Loon/Lpx/';
const R = 'https://raw.githubusercontent.com/ifflagged/Romeo/main/Modules/Loon/Kelee/';

const p = (slug, file, mirrorName) => ({
  slug,
  sources: [R + (mirrorName || file), K + file],
  policy: 'REJECT',
});

module.exports = {
  // 我们自己产出的模块仓库（Clash 里填的 raw 地址前缀）
  rawBase: 'https://raw.githubusercontent.com/ran2360/clash-modules/main',
  OUT_DIR: 'modules',
  UA: 'clash.meta/1.19.34',

  PLUGINS: [
    p('meiyou', 'MeetYou_remove_ads.lpx'),
    p('jd', 'JD_remove_ads.lpx'),
    p('pinduoduo', 'PinDuoDuo_remove_ads.lpx'),
    p('bilibili', 'Bilibili_remove_ads.lpx'),
    p('12306', '12306_remove_ads.lpx'),
    p('amap', 'Amap_remove_ads.lpx'),
    p('xunlei', 'XunLei_remove_ads.lpx'),
    p('weidian', 'WeiDian_remove_ads.lpx', 'Weidian_remove_ads.lpx'),
    p('smzdm', 'SMZDM_remove_ads.lpx', 'smzdm_remove_ads.lpx'),
    p('zhuanzhuan', 'ZhuanZhuan_remove_ads.lpx'),
    p('weifeng', 'WPForum_remove_ads.lpx'),
    p('taobaotravel', 'TaobaoTravel_remove_ads.lpx'),
    p('kugouyouth', 'KuGouYouth_remove_ads.lpx'),
    p('picc', 'PICC_Insurance_remove_ads.lpx'),
    p('keli-adfilter', 'Remove_ads_by_keli.lpx'),
    p('block-httpdns', 'Block_HTTPDNS.lpx'),
    p('block-advertisers', 'BlockAdvertisers.lpx'),
  ],
};
