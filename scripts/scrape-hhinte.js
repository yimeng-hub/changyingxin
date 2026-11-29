'use strict';
/**
 * 抓取 hhinte.com 各品牌分类商品 -> 导入本站
 *
 * 用法：
 *   node scripts/scrape-hhinte.js --pages=10              # 全部 8 个分类，每个 10 页
 *   node scripts/scrape-hhinte.js --pages=3 --cats=36,43  # 只抓指定分类
 *   node scripts/scrape-hhinte.js --pages=2 --dry         # 只抓不写库
 *
 * 分类对照（来自站点导航）：
 *   36 SMC / 43 FESTO / 49 SICK / 57 KEYENCE / 58 CKD / 59 SIEMENS
 *   55 特价SMC现货 / 56 特价FESTO现货 / 60 SMC化工（无商品，跳过）
 *
 * 说明：
 * - 图片域名 images.hhinte.com 证书过期，自动切换到同源 OSS 域名下载
 * - 按型号幂等 upsert，重复执行只更新不重复
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const db = require('../src/db');

const args = process.argv.slice(2);
const argVal = (k, def) => {
  const hit = args.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split('=')[1] : def;
};
const PAGES = Number(argVal('pages', 10)) || 10;
const DRY = args.includes('--dry');
// 详情页每次 2~4 秒，900 条要半小时以上；默认从标题解析型号，需要详情时加 --with-detail
const WITH_DETAIL = args.includes('--with-detail');

const BASE = 'https://www.hhinte.com';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const IMG_DIR = path.join(ROOT, 'public', 'uploads', 'products');

// 分类配置：hhinte 分类 id -> 本站品牌 code + 标签 + 本站产品类型（按名称匹配）
// 注：6 个品牌主分类翻页到第 11 页源站就 500/超时，因此再抓 13 个子分类（可翻深页）
const CATS = [
  { id: 36, label: 'SMC', brand: 'SMC', catName: '气压' },
  { id: 43, label: 'FESTO/费斯托', brand: 'FESTO', catName: '气压' },
  { id: 49, label: 'SICK/西克', brand: 'SICK', catName: '仪器仪表' },
  { id: 57, label: 'KEYENCE/基恩士', brand: 'KEYENCE', catName: '仪器仪表' },
  { id: 58, label: 'CKD/喜开理', brand: 'CKD', catName: '气压' },
  { id: 59, label: 'SIEMENS/西门子', brand: 'SIEMENS', catName: '工业自动控制系统' },
  { id: 55, label: '特价SMC现货', brand: 'SMC', catName: '气压', tag: 'hot' },
  { id: 56, label: '特价FESTO现货', brand: 'FESTO', catName: '气压', tag: 'hot' },
  // 子分类：品牌由商品标题自动识别
  { id: 42, label: '子分类-42 精密调压阀', brand: 'AUTO', max: 5 },
  { id: 41, label: '子分类-41 气动辅助', brand: 'AUTO', max: 30 },
  { id: 40, label: '子分类-40 气动控制', brand: 'AUTO', max: 21 },
  { id: 39, label: '子分类-39 气动执行', brand: 'AUTO', max: 20 },
  { id: 38, label: '子分类-38 气动执行B', brand: 'AUTO', max: 30 },
  { id: 37, label: '子分类-37 气源处理', brand: 'AUTO', max: 8 },
  { id: 48, label: '子分类-48 真空元件F', brand: 'AUTO', max: 20 },
  { id: 47, label: '子分类-47 气动辅助F', brand: 'AUTO', max: 10 },
  { id: 46, label: '子分类-46 气动控制S', brand: 'AUTO', max: 30 },
  { id: 45, label: '子分类-45 气动执行F', brand: 'AUTO', max: 4 },
  { id: 44, label: '子分类-44 气源处理F', brand: 'AUTO', max: 20 },
  { id: 53, label: '子分类-53 减压阀', brand: 'AUTO', max: 12 },
  { id: 52, label: '子分类-52 电磁阀', brand: 'AUTO', max: 15 },
];

/** 从商品标题识别品牌 */
function detectBrand(title) {
  const t = String(title || '').trim();
  if (/^SMC\b|^SMC[\s/]/i.test(t)) return 'SMC';
  if (/^FESTO\b/i.test(t)) return 'FESTO';
  if (/^SICK|^西克/i.test(t)) return 'SICK';
  if (/^KEYENCE|^基恩士/i.test(t)) return 'KEYENCE';
  if (/^CKD|^喜开理/i.test(t)) return 'CKD';
  if (/^SIEMENS|^西门子/i.test(t)) return 'SIEMENS';
  return '';
}

const BRAND_CAT = { SMC: '气压', FESTO: '气压', CKD: '气压', SICK: '仪器仪表', KEYENCE: '仪器仪表', SIEMENS: '工业自动控制系统' };

const only = argVal('cats', '');
const targets = only ? CATS.filter((c) => only.split(',').includes(String(c.id))) : CATS;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(400);
    }
  }
}

/**
 * 从商品标题里解析型号。
 * 例：
 *   "SMC MB100VZ-PS"                          -> MB100VZ-PS
 *   "SICK/西克 混合式光电传感器 ZTE18-9AB1G2 1个"  -> ZTE18-9AB1G2
 *   "CKD/喜开理 调速器 调速器SC3W-6-6 SC3W-6-6/K 1个" -> SC3W-6-6/K
 */
function modelFromTitle(title) {
  let s = String(title || '').trim();
  // 去掉尾部数量单位
  s = s.replace(/\s*\d+\s*(个|台|件|套|只|支|米|卷|盒|包|把|片|条)\s*$/g, '').trim();
  const tokens = s.split(/\s+/);
  // 从后往前找一个像型号的 token（含数字，且不是纯中文）
  for (let i = tokens.length - 1; i >= 0 && i >= tokens.length - 4; i--) {
    const t = tokens[i].replace(/[，,。;；]+$/, '');
    if (!/[0-9]/.test(t)) continue;
    if (/[\u4e00-\u9fa5]/.test(t) && t.replace(/[\u4e00-\u9fa5]/g, '').length < 3) continue;
    return t;
  }
  // 兜底：去品牌前缀后的整体（截断）
  return s.replace(/^[A-Za-z]{2,}\s*[/／]?\s*[\u4e00-\u9fa5]*\s*/, '').slice(0, 40) || s.slice(0, 40);
}

function clean(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseList(html, catId) {
  const items = [];
  const chunks = html.split('<div class="col-xs-6 col-sm-4 col-md-3">').slice(1);
  for (const chunk of chunks) {
    const link = chunk.match(/<a href="(https:\/\/www\.hhinte\.com\/product-\d+\.html)" class="st-thumb">/);
    if (!link) continue;
    const img = chunk.match(/<img[^>]*src="([^"]+)"/);
    const title = chunk.match(/<h5 title="([^"]*)"/);
    const price = chunk.match(/<del[^>]*>\s*¥?\s*([\d.,]+)\s*<\/del>/);
    const clicks = chunk.match(/([\d,]+)\s*次点击/);
    items.push({
      catId,
      sourceUrl: link[1],
      imageUrl: img ? img[1].split('?')[0] : '',
      title: title ? clean(title[1]) : '',
      price: price ? Number(price[1].replace(/,/g, '')) : 0,
      clicks: clicks ? Number(clicks[1].replace(/,/g, '')) : 0,
    });
  }
  return items;
}

function parseDetail(html) {
  const code = html.match(/产品编号[:：]\s*([^<\n]+)/);
  const lead = html.match(/货期[:：]\s*([^<\n]+)/);
  return { productCode: code ? clean(code[1]) : '', leadTime: lead ? clean(lead[1]) : '' };
}

function safeName(s) {
  return String(s).replace(/[^\w.\-]+/g, '_').slice(0, 60);
}

async function downloadImage(url, filename) {
  const target = path.join(IMG_DIR, filename);
  if (fs.existsSync(target) && fs.statSync(target).size > 1024) return filename;
  const oss = url.replace('https://images.hhinte.com', 'https://hhinte.oss-cn-beijing.aliyuncs.com');
  let lastErr;
  for (const u of [oss, url]) {
    try {
      const res = await fetch(u, { headers: { 'User-Agent': UA, Referer: BASE } });
      if (!res.ok) throw new Error('img HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 512) throw new Error('图片过小');
      fs.writeFileSync(target, buf);
      return filename;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function mapLimit(list, limit, fn) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, list.length) }, async () => {
      while (i < list.length) {
        const idx = i++;
        out[idx] = await fn(list[idx], idx);
      }
    })
  );
  return out;
}

(async () => {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  console.log(`[scrape] 目标分类 ${targets.length} 个，每个 ${PAGES} 页\n`);

  // 1) 逐分类抓列表
  const byCat = new Map();
  for (const c of targets) {
    const list = [];
    const maxPage = c.max || PAGES;
    for (let p = 1; p <= maxPage; p++) {
      const url = p === 1 ? `${BASE}/category-${c.id}.html` : `${BASE}/category-${c.id}.html?page=${p}`;
      try {
        const html = await get(url);
        const items = parseList(html, c.id);
        list.push(...items);
      } catch (e) {
        console.warn(`  ! ${c.label} 第${p}页失败: ${e.message}`);
      }
      await sleep(350);
    }
    console.log(`  ${c.label.padEnd(14)} 抓到 ${list.length} 条`);
    byCat.set(c.id, list);
  }

  // 2) 合并去重（同型号只保留一条；特价分类给已有商品打 hot 标）
  const merged = new Map();
  for (const c of targets) {
    for (const it of byCat.get(c.id) || []) {
      const key = it.title;
      if (merged.has(key)) {
        const prev = merged.get(key);
        if (c.tag) prev.tags.add(c.tag);
        prev.catIds.add(c.id);
      } else {
        merged.set(key, { ...it, catIds: new Set([c.id]), tags: new Set(c.tag ? [c.tag] : []) });
      }
    }
  }
  const list = [...merged.values()];
  console.log(`\n[scrape] 去重后 ${list.length} 条，开始抓详情与图片…\n`);

  const brandOfCat = new Map(CATS.map((c) => [c.id, c]));

  // 3) 详情 + 图片
  let done = 0;
  const enriched = await mapLimit(list, 6, async (it) => {
    let detail = { productCode: '', leadTime: '' };
    if (WITH_DETAIL) {
      try {
        detail = parseDetail(await get(it.sourceUrl));
      } catch (e) {
        console.warn(`  ! 详情失败 ${it.sourceUrl}: ${e.message}`);
      }
    }
    const model = (detail.productCode || modelFromTitle(it.title)).trim();
    let image = '';
    if (it.imageUrl) {
      try {
        const fname = `hh-${safeName(model)}.jpg`;
        await downloadImage(it.imageUrl, fname);
        image = `/uploads/products/${fname}`;
      } catch (e) {
        console.warn(`  ! 图片失败 ${model}: ${e.message}`);
      }
    }
    done++;
    if (done % 20 === 0) console.log(`  …已处理 ${done}/${list.length}`);
    return { ...it, ...detail, model, image };
  });

  fs.writeFileSync(path.join(__dirname, 'hhinte-products.json'), JSON.stringify(
    enriched.map((e) => ({ ...e, catIds: [...e.catIds], tags: [...e.tags] })), null, 2
  ));

  if (DRY) {
    console.log('[scrape] --dry 模式，未写库');
    return;
  }

  // 4) 写入数据库
  await db.init();
  const d = db.read();
  let created = 0;
  let updated = 0;

  const catByName = (n) => d.categories.find((c) => c.name.includes(n));

  enriched.forEach((it) => {
    const sku = it.model || it.title;
    // 主分类：优先用非特价的那个
    const mainCatId = [...it.catIds].sort((a, b) => (Number(!!brandOfCat.get(a).tag) - Number(!!brandOfCat.get(b).tag)))[0];
    const conf = brandOfCat.get(mainCatId) || CATS[0];
    const code = detectBrand(it.title) || (conf.brand === 'AUTO' ? '' : conf.brand);
    const brand = d.brands.find((b) => b.code === code);
    const catName = BRAND_CAT[code] || conf.catName || '气压';
    const cat = catByName(catName) || d.categories[0];

    const base = {
      sku,
      productCode: it.productCode || sku,
      brandId: brand ? brand.id : '',
      categoryId: cat ? cat.id : '',
      name: it.title,
      nameEn: it.title,
      price: it.price,
      originalPrice: 0,
      currency: 'CNY',
      currencySymbol: '¥',
      rating: 5,
      reviews: 0,
      clicks: it.clicks || 0,
      stock: 0,
      image: it.image || '',
      gallery: [],
      leadTime: it.leadTime || '',
      description: `${it.title}。${code || "原装"} 正品，含税可开票，货期详询客服。`,
      descriptionEn: `${it.title}. Genuine ${code || "original"} product. Tax included, invoice available. Lead time on request.`,
      sourceUrl: it.sourceUrl,
      tags: [...it.tags],
      active: true,
    };
    const exist = d.products.find((p) => p.sku === sku);
    if (exist) {
      // 保留人工改过的图片与标签
      Object.assign(exist, base, {
        image: exist.image && !exist.image.includes('/uploads/products/hh-') ? exist.image : base.image,
      });
      updated++;
    } else {
      d.products.push({ id: db.uid('prod'), ...base, createdAt: new Date().toISOString() });
      created++;
    }
  });

  db.save();
  console.log(`\n[scrape] 完成：新增 ${created}，更新 ${updated}，当前商品总数 ${d.products.length}`);
})().catch((e) => {
  console.error('[scrape] 失败:', e);
  process.exit(1);
});
