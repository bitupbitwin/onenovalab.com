import { browserExecutablePath, loadPlaywright } from '../../source/ImageHarvester/ImageHarvester/tests/load-playwright.mjs';
const { chromium } = await loadPlaywright();
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const extPath = join(__dirname, '../../source/ImageHarvester/ImageHarvester');
const outputDir = join(__dirname, '../../.cache/image-harvester');
mkdirSync(outputDir, { recursive: true });
const executablePath = browserExecutablePath();
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ig-')), {
  ...(executablePath ? { executablePath } : {}),
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`],
  viewport: { width: 1200, height: 820 },
  colorScheme: 'light',
});
try {
let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
const extId = sw.url().split('/')[2];

// 用彩色 SVG data URI 当作缩略图，画面更好看
function svg(w, h, c, label) {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><rect width='100%' height='100%' fill='${c}'/><text x='50%' y='50%' fill='#fff' font-size='${Math.round(h/6)}' text-anchor='middle' dominant-baseline='middle' font-family='sans-serif'>${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
const colors = ['#3f6cff', '#e5484d', '#12b76a', '#f79009', '#6352ff', '#0ea5e9', '#d946ef', '#14b8a6'];
const images = colors.map((c, i) => ({
  url: svg(800 + i * 80, 600 + i * 40, c, (800 + i * 80) + '×' + (600 + i * 40)),
  width: 800 + i * 80, height: 600 + i * 40, alt: 'demo ' + i, source: 'img',
}));
const session = { sessionId: 'sess_shot', pageUrl: 'https://demo.example.com/gallery', pageTitle: '示例相册', createdAt: Date.now(), images };
await sw.evaluate((s) => chrome.storage.local.set({ [s.sessionId]: s }), session);

const page = await ctx.newPage();
await page.goto(`chrome-extension://${extId}/grabber.html?session=sess_shot`, { waitUntil: 'load' });
await page.waitForSelector('.card:not(.filtered-out)');
await page.waitForTimeout(600);
await page.screenshot({ path: join(outputDir, '01-overview.png') });
// 选中前几张展示选中态
await page.locator('.card:not(.filtered-out)').nth(0).click();
await page.locator('.card:not(.filtered-out)').nth(2).click();
await page.locator('.card:not(.filtered-out)').nth(4).click();
// 展示滑块区间与打包下载勾选
await page.evaluate(() => {
  const lo = document.querySelector('#widthRange .range-min');
  lo.value = 960;
  lo.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForFunction(() => document.querySelectorAll('.card:not(.filtered-out)').length === 6);
await page.screenshot({ path: join(outputDir, '02-filter.png') });
await page.check('#zipMode');
await page.selectOption('#nameMode', 'page-index');
await page.fill('#folderName', 'onenova-demo');
await page.waitForTimeout(400);
await page.screenshot({ path: join(outputDir, '03-package.png'), fullPage: false });
} finally {
  await ctx.close();
}
console.log('截图已保存到 .cache/image-harvester');
