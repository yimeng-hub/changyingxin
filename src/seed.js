'use strict';
/**
 * 初始化种子数据。
 * 运行：node src/seed.js  （仅在 data/db.json 不存在时写入默认数据）
 * 如需重置，删除 data/db.json 后重新运行。
 */
const db = require('./db');
const bcrypt = require('bcryptjs');

(async () => {
  await db.init();
  const data = db.read();
if (data && data.settings && Object.keys(data.settings).length) {
  console.log('[seed] 数据库已存在，跳过初始化。如需重置请删除 data/db.json。');
  process.exit(0);
}

const now = new Date().toISOString();

const settings = {
  siteName: '北京长盈鑫科技有限公司',
  siteNameEn: 'Beijing Changyingxin Technology Co., Ltd.',
  shortName: '长盈鑫',
  shortNameEn: 'CYX Tech',
  slogan: '工业自动化与电子元器件全球供应商',
  sloganEn: 'Your Global Partner for Industrial Automation & Electronics',
  logoText: 'CYX',
  contactEmail: 'sales@cyx-tech.com',
  contactPhone: '+86-10-8888-8888',
  whatsapp: '+86-138-0000-0000',
  address: '北京市海淀区中关村科技园',
  addressEn: 'Zhongguancun Science Park, Haidian District, Beijing, China',
  seoTitle: '北京长盈鑫科技 | SMC·费斯托·CKD·西门子·基恩士·ABB 等国际品牌工业自动化与电子元器件全球供应',
  seoTitleEn: 'Beijing Changyingxin Tech | Authorized SMC·Festo·CKD·Siemens·ABB Brands — Industrial Automation & Components',
  seoDescription: '长盈鑫科技代理 SMC、费斯托、CKD、西克、西门子、基恩士、欧姆龙、ABB、安川、三菱等国际品牌，提供工业自动化、电子元器件、气动液压、传感测控与技术服务一站式国际贸易。',
  seoDescriptionEn: 'Changyingxin distributes SMC, Festo, CKD, SICK, Siemens, KEYENCE, Omron, ABB, Yaskawa, Mitsubishi and more — industrial automation, electronics, pneumatics, sensing and technical services worldwide.',
  seoKeywords: 'SMC,费斯托,CKD,西克,西门子,基恩士,欧姆龙,ABB,安川,三菱,工业自动化,电子元器件,气动元件,传感器,国际贸易',
  seoKeywordsEn: 'SMC,Festo,CKD,SICK,Siemens,KEYENCE,Omron,ABB,Yaskawa,Mitsubishi,industrial automation,electronic components,pneumatic,sensor,international trade',
  aboutText: '北京长盈鑫科技有限公司专注于工业自动化与电子元器件领域的国际贸易，代理及分销 SMC、费斯托、CKD、西门子、基恩士、ABB、欧姆龙、罗克韦尔等全球一线品牌，产品覆盖气动液压元件、传感器与测控仪表、运动控制与伺服系统、工业机器人及工业软件。我们为装备制造、电子、汽车、能源等行业客户提供选型咨询、批量采购、技术支持和全球物流一站式服务，致力于成为可靠的工业供应链伙伴。',
  aboutTextEn: 'Beijing Changyingxin Technology specializes in international trade of industrial automation and electronic components. We distribute world-leading brands — SMC, Festo, CKD, Siemens, KEYENCE, ABB, Omron, Rockwell and more — covering pneumatics, sensing & instruments, motion control & servo, industrial robots and software. We provide selection consulting, bulk sourcing, engineering support and global logistics for customers in equipment manufacturing, electronics, automotive and energy.',
  currency: 'USD',
  currencySymbol: '$',
  i18n: true,
};

// 轮播图（banner）
const slides = [
  {
    id: db.uid('slide'),
    title: '工业自动化与电子元器件全球供应商',
    titleEn: 'Global Supplier of Industrial Automation & Electronic Components',
    subtitle: '授权代理 SMC · 费斯托 · CKD · 西门子 · 基恩士 · ABB · 欧姆龙 等 26 个国际一线品牌',
    subtitleEn: 'Authorized distributor of 26 brands: SMC · Festo · CKD · Siemens · KEYENCE · ABB · OMRON…',
    image: '/uploads/slides/slide1.svg',
    link: '/?lang=zh#categories',
    sort: 1,
    active: true,
  },
  {
    id: db.uid('slide'),
    title: '电子元器件现货直发',
    titleEn: 'Electronic Components In Stock',
    subtitle: '全球仓库，7 天交付',
    subtitleEn: 'Global warehouses, 7-day delivery',
    image: '/uploads/slides/slide2.svg',
    link: '/?lang=zh#hot',
    sort: 2,
    active: true,
  },
  {
    id: db.uid('slide'),
    title: '技术服务 · 技术开发 · 技术转让',
    titleEn: 'Technical Services & Transfer',
    subtitle: '资深工程师团队，按需定制',
    subtitleEn: 'Senior engineers, customized on demand',
    image: '/uploads/slides/slide3.svg',
    link: '/?lang=zh#contact',
    sort: 3,
    active: true,
  },
];

// 产品类型（二级筛选维度）
const categories = [
  { id: db.uid('cat'), name: '技术服务与咨询', nameEn: 'Technical Services', icon: '🛠️', color: '#ff6a00', image: '/uploads/categories/cat1.svg', sort: 1, active: true },
  { id: db.uid('cat'), name: '电子元器件', nameEn: 'Electronic Components', icon: '🔌', color: '#ff4742', image: '/uploads/categories/cat2.svg', sort: 2, active: true },
  { id: db.uid('cat'), name: '工业自动控制系统', nameEn: 'Automation Control', icon: '⚙️', color: '#2b7de9', image: '/uploads/categories/cat3.svg', sort: 3, active: true },
  { id: db.uid('cat'), name: '工业控制计算机', nameEn: 'Industrial PCs', icon: '💻', color: '#7b5cff', image: '/uploads/categories/cat4.svg', sort: 4, active: true },
  { id: db.uid('cat'), name: '工业机器人', nameEn: 'Industrial Robots', icon: '🤖', color: '#00b386', image: '/uploads/categories/cat5.svg', sort: 5, active: true },
  { id: db.uid('cat'), name: '机械设备', nameEn: 'Machinery', icon: '🏭', color: '#e08600', image: '/uploads/categories/cat6.svg', sort: 6, active: true },
  { id: db.uid('cat'), name: '仪器仪表', nameEn: 'Instruments', icon: '📟', color: '#d6336c', image: '/uploads/categories/cat7.svg', sort: 7, active: true },
  { id: db.uid('cat'), name: '液气密元件及系统', nameEn: 'Fluid & Sealing', icon: '🔧', color: '#0c8599', image: '/uploads/categories/cat8.svg', sort: 8, active: true },
  { id: db.uid('cat'), name: '电子产品', nameEn: 'Electronics', icon: '📱', color: '#5c7cfa', image: '/uploads/categories/cat9.svg', sort: 9, active: true },
  { id: db.uid('cat'), name: '软件', nameEn: 'Software', icon: '💾', color: '#495057', image: '/uploads/categories/cat10.svg', sort: 10, active: true },
  { id: db.uid('cat'), name: '气压/液压动力机械', nameEn: 'Pneumatic/Hydraulic', icon: '🛢️', color: '#9c6644', image: '/uploads/categories/cat11.svg', sort: 11, active: true },
];

// 品牌（一级导航 / 一级 tab）
const brands = [
  { id: db.uid('brand'), code: 'SMC', name: 'SMC', nameEn: 'SMC', color: '#e2231a', sort: 1, active: true },
  { id: db.uid('brand'), code: 'FESTO', name: '费斯托', nameEn: 'Festo', color: '#009ee3', sort: 2, active: true },
  { id: db.uid('brand'), code: 'CKD', name: '喜开理', nameEn: 'CKD', color: '#005bac', sort: 3, active: true },
  { id: db.uid('brand'), code: 'SICK', name: '西克', nameEn: 'SICK', color: '#f39200', sort: 4, active: true },
  { id: db.uid('brand'), code: 'SIEMENS', name: '西门子', nameEn: 'Siemens', color: '#009999', sort: 5, active: true },
  { id: db.uid('brand'), code: 'KEYENCE', name: '基恩士', nameEn: 'KEYENCE', color: '#1c1c1c', sort: 6, active: true },
  { id: db.uid('brand'), code: 'OMRON', name: '欧姆龙', nameEn: 'Omron', color: '#0a4d8c', sort: 7, active: true },
  { id: db.uid('brand'), code: 'BANNER', name: '邦纳', nameEn: 'Banner', color: '#e31837', sort: 8, active: true },
  { id: db.uid('brand'), code: 'BALUFF', name: '巴鲁夫', nameEn: 'Balluff', color: '#ed1c24', sort: 9, active: true },
  { id: db.uid('brand'), code: 'PF', name: '倍加福', nameEn: 'Pepperl+Fuchs', color: '#e2001a', sort: 10, active: true },
  { id: db.uid('brand'), code: 'TURCK', name: '图尔克', nameEn: 'Turck', color: '#002b5c', sort: 11, active: true },
  { id: db.uid('brand'), code: 'PISCO', name: 'PISCO', nameEn: 'PISCO', color: '#0066b3', sort: 12, active: true },
  { id: db.uid('brand'), code: 'KOGANEI', name: '小金井', nameEn: 'Koganei', color: '#009640', sort: 13, active: true },
  { id: db.uid('brand'), code: 'AIRTAC', name: '亚德客', nameEn: 'AirTAC', color: '#005bab', sort: 14, active: true },
  { id: db.uid('brand'), code: 'YASKAWA', name: '安川', nameEn: 'Yaskawa', color: '#009cde', sort: 15, active: true },
  { id: db.uid('brand'), code: 'MITSUBISHI', name: '三菱', nameEn: 'Mitsubishi', color: '#e60012', sort: 16, active: true },
  { id: db.uid('brand'), code: 'INOVANCE', name: '汇川', nameEn: 'Inovance', color: '#0c8bce', sort: 17, active: true },
  { id: db.uid('brand'), code: 'HECHUAN', name: '禾川', nameEn: 'Hcfa', color: '#2b7de9', sort: 18, active: true },
  { id: db.uid('brand'), code: 'KINCO', name: '步科', nameEn: 'Kinco', color: '#f2a900', sort: 19, active: true },
  { id: db.uid('brand'), code: 'INVT', name: '英威腾', nameEn: 'INVT', color: '#1b6fb3', sort: 20, active: true },
  { id: db.uid('brand'), code: 'EMERSON', name: '爱默生', nameEn: 'Emerson', color: '#0072ce', sort: 21, active: true },
  { id: db.uid('brand'), code: 'SWAGELOK', name: '世伟洛克', nameEn: 'Swagelok', color: '#003a70', sort: 22, active: true },
  { id: db.uid('brand'), code: 'ASCO', name: 'ASCO', nameEn: 'ASCO', color: '#c8102e', sort: 23, active: true },
  { id: db.uid('brand'), code: 'LEGRIS', name: '乐可利', nameEn: 'Legris', color: '#00a651', sort: 24, active: true },
  { id: db.uid('brand'), code: 'ABB', name: 'ABB', nameEn: 'ABB', color: '#cc0000', sort: 25, active: true },
  { id: db.uid('brand'), code: 'AB', name: '罗克韦尔AB', nameEn: 'Rockwell AB', color: '#009ddc', sort: 26, active: true },
];

const cat = (i) => categories[i].id;
const bid = (code) => { const b = brands.find((x) => x.code === code); return b ? b.id : ''; };

// 热门商品（含品牌归属）
// 商品不再内置演示数据，真实商品由抓取脚本导入：npm run import:hhinte
const products = [];

// 促销活动
const promotions = [
  {
    id: db.uid('promo'), title: '新客首单立减', titleEn: 'New Customer Discount',
    subtitle: '注册即享首单 5% OFF', subtitleEn: '5% OFF first order on sign-up',
    image: '/uploads/promotions/promo1.svg', discountText: '5% OFF', link: '/?lang=zh#hot',
    startDate: now, endDate: '', sort: 1, active: true,
  },
  {
    id: db.uid('promo'), title: '批量采购特惠', titleEn: 'Bulk Order Deals',
    subtitle: '满 100 件享阶梯折扣', subtitleEn: 'Tiered discount over 100 pcs',
    image: '/uploads/promotions/promo2.svg', discountText: 'UP TO 15%', link: '/?lang=zh#hot',
    startDate: now, endDate: '', sort: 2, active: true,
  },
  {
    id: db.uid('promo'), title: '技术服务套餐', titleEn: 'Service Packages',
    subtitle: '方案设计 + 集成 + 培训', subtitleEn: 'Design + Integration + Training',
    image: '/uploads/promotions/promo3.svg', discountText: 'FREE QUOTE', link: '/?lang=zh#contact',
    startDate: now, endDate: '', sort: 3, active: true,
  },
];

const messages = [];
const admins = [
  {
    id: db.uid('admin'),
    username: 'admin',
    // 默认密码 admin123 —— 上线前请务必在后台修改
    passwordHash: bcrypt.hashSync('admin123', 10),
    role: 'admin',
    createdAt: now,
  },
];

const full = { settings, slides, categories, brands, products, promotions, messages, admins };
// 写入缓存并持久化
Object.assign(db.read(), full);
db.save();

console.log('[seed] 初始化完成：');
console.log('  品牌:', brands.length, '| 产品类型:', categories.length, '| 商品:', products.length, '| 轮播:', slides.length, '| 促销:', promotions.length);
console.log('  后台管理员账号：admin / admin123（请尽快修改）');
  await db.flush();
})();
