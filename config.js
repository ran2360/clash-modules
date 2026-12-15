/**
 * 插件清单 —— 改这里就能增减
 *
 * slug      : 输出文件名，也是模块标识，别随便改
 * url       : 上游 Loon 插件地址（这就是「随上游更新」的源头）
 * policy    : 规则命中的动作，默认 REJECT；要放行的填 DIRECT
 * note      : 附加到模块描述后面
 */
module.exports = {
  // 上游原始文件所在的仓库（fork 后改成自己的用户名）
  rawBase: 'https://raw.githubusercontent.com/ran2360/clash-modules/main',
  OUT_DIR: 'modules',
  UA: 'clash.meta/1.19.34',

  PLUGINS: [
    {
      slug: 'meiyou',
      url: 'https://kelee.one/Tool/Loon/Lpx/MeetYou_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'jd',
      url: 'https://kelee.one/Tool/Loon/Lpx/JD_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'pinduoduo',
      url: 'https://kelee.one/Tool/Loon/Lpx/PinDuoDuo_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'bilibili',
      url: 'https://kelee.one/Tool/Loon/Lpx/Bilibili_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: '12306',
      url: 'https://kelee.one/Tool/Loon/Lpx/12306_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'amap',
      url: 'https://kelee.one/Tool/Loon/Lpx/Amap_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'xunlei',
      url: 'https://kelee.one/Tool/Loon/Lpx/XunLei_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'weidian',
      url: 'https://kelee.one/Tool/Loon/Lpx/Weidian_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'smzdm',
      url: 'https://kelee.one/Tool/Loon/Lpx/smzdm_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'zhuanzhuan',
      url: 'https://kelee.one/Tool/Loon/Lpx/ZhuanZhuan_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'weifeng',
      url: 'https://kelee.one/Tool/Loon/Lpx/WPForum_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'taobaotravel',
      url: 'https://kelee.one/Tool/Loon/Lpx/TaobaoTravel_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'kugouyouth',
      url: 'https://kelee.one/Tool/Loon/Lpx/KuGouYouth_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'picc',
      url: 'https://kelee.one/Tool/Loon/Lpx/PICC_Insurance_remove_ads.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'keli-adfilter',
      url: 'https://kelee.one/Tool/Loon/Lpx/Remove_ads_by_keli.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'block-httpdns',
      url: 'https://kelee.one/Tool/Loon/Lpx/Block_HTTPDNS.lpx',
      policy: 'REJECT',
    },
    {
      slug: 'block-advertisers',
      url: 'https://kelee.one/Tool/Loon/Lpx/BlockAdvertisers.lpx',
      policy: 'REJECT',
    },
  ],
};
