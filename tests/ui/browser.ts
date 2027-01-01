/**
 * Mở web bằng trình duyệt thật để kiểm tra giao diện. Dùng Chrome có sẵn trên máy (GitHub Actions cũng cài sẵn) nên
 * không phải tải thêm trình duyệt. Chạy bản đã build trong dist/, đúng bản người dùng nhận được.
 */

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, BrowserContext, Page, Route } from 'playwright-core';
import { todayInVietnam } from '../../src/modules/assistant/vietnamese.ts';
import { rawForecastFrom } from '../forecast-data.ts';
import { useTestApp } from '../helpers.ts';

process.env.NODE_ENV = 'production'; // src/web/static.ts phục vụ dist/

export const DESKTOP = { viewport: { width: 1440, height: 900 } };
export const PHONE = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };
export const NARROW_PHONE = { ...PHONE, viewport: { width: 320, height: 640 } }; // Nơi chữ dễ đè lên nhau nhất
type Device = typeof DESKTOP | typeof PHONE;

const WAIT_MS = 10_000;
const FAILURES = '.cache/ui-failures'; // Ảnh chụp lúc hỏng, CI đính kèm vào lần chạy

/** Font thật quyết định chữ dài ngắn nên vẫn tải, nhưng mạng chậm thì dùng font của máy chứ không chờ mãi. */
const fonts = new Map<string, Parameters<Route['fulfill']>[0]>();
async function serveFont(route: Route): Promise<void> {
  const url = route.request().url();
  if (!fonts.has(url)) {
    try {
      const response = await route.fetch({ timeout: 5000 });
      fonts.set(url, { status: response.status(), headers: response.headers(), body: await response.body() });
    } catch {
      fonts.set(url, { status: 200, contentType: 'text/css', body: '' });
    }
  }
  await route.fulfill(fonts.get(url));
}

/** Lỗi JavaScript, và tệp hoặc API của web không tải được. Mã 401 là câu trả lời bình thường khi sai mật khẩu. */
function watchErrors(page: Page, baseUrl: string): string[] {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(`Lỗi JavaScript: ${err.message}`));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(`console.error: ${message.text()}`);
  });
  page.on('response', response => {
    if (response.url().startsWith(baseUrl) && response.status() >= 400 && response.status() !== 401) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  return errors;
}

export function useBrowser() {
  let browser: Browser;
  const realFetch = globalThis.fetch;

  // Đăng ký trước useTestApp để trình duyệt đóng trước máy chủ.
  before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
    globalThis.fetch = async (input, init) => String(input).includes('open-meteo.com')
      ? Response.json(rawForecastFrom(todayInVietnam()))
      : realFetch(input, init);
  });
  after(async () => {
    globalThis.fetch = realFetch;
    await browser?.close();
  });
  const app = useTestApp({ realtime: true });

  async function openContext(device: Device): Promise<BrowserContext> {
    // Tắt chuyển động (css/accessibility.css) để không đo phải thứ đang trượt vào
    const context = await browser.newContext({ ...device, reducedMotion: 'reduce', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
    context.setDefaultTimeout(WAIT_MS);
    await context.route(url => url.origin !== app.url(), route =>
      (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(route.request().url()) ? serveFont(route) : route.abort()));
    return context;
  }

  /** Một ca kiểm thử trên trang web vừa mở. Có lỗi ngầm trong lúc chạy thì cũng tính là hỏng. */
  function testOnWeb(name: string, device: Device, steps: (page: Page) => Promise<void>): void {
    test(name, async () => {
      const context = await openContext(device);
      const page = await context.newPage();
      const errors = watchErrors(page, app.url());
      try {
        await page.goto(app.url());
        await steps(page);
        assert.deepEqual(errors, [], 'web báo lỗi trong lúc chạy');
      } catch (err) {
        await page.screenshot({ path: `${FAILURES}/${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.png` });
        throw err;
      } finally {
        await context.close();
      }
    });
  }

  return { app, testOnWeb };
}

/** Các phần có chữ bị tràn ra ngoài mép trái hoặc phải màn hình, trừ khi nằm trong khung tự cuộn ngang. */
export const textOffScreen = (page: Page) => page.evaluate<string[]>(`(() => {
  const width = document.documentElement.clientWidth;
  const isClipped = element => {
    for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
      if (!box.matches('.main-wrapper') && getComputedStyle(box).overflowX !== 'visible') return true;
    }
    return false;
  };
  const hasOwnText = element => [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
  return [...document.querySelectorAll('body *')].filter(element => {
    const { left, right, width: size, height } = element.getBoundingClientRect();
    return size > 0 && height > 0 && (right > width + 1 || left < -1)
      && hasOwnText(element) && element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !isClipped(element);
  }).map(element => element.className + ': ' + element.textContent.trim().slice(0, 60));
})()`);

/** Các cặp dòng chữ nằm đè lên nhau trong trang đang mở. Chỉ tính phần thật sự nhìn thấy của mỗi dòng. */
export const overlappingText = (page: Page) => page.evaluate<string[]>(`(() => {
  const visiblePart = (element, line) => {
    const part = { left: line.left, right: line.right, top: line.top, bottom: line.bottom };
    for (let box = element; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflowX === 'visible') continue;
      const edge = box.getBoundingClientRect();
      part.left = Math.max(part.left, edge.left); part.right = Math.min(part.right, edge.right);
      part.top = Math.max(part.top, edge.top); part.bottom = Math.min(part.bottom, edge.bottom);
    }
    return part;
  };
  const lines = [];
  const walker = document.createTreeWalker(document.querySelector('.tab-content.active'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const element = node.parentElement;
    if (!node.data.trim() || element.matches('.player-card-bg-number')) continue; // Số áo in chìm sau thẻ cầu thủ
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) lines.push({ node, text: node.data.trim().slice(0, 40), ...visiblePart(element, line) });
  }
  const found = new Set();
  lines.forEach((a, i) => lines.slice(i + 1).forEach(b => {
    if (a.node === b.node) return;
    const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    // Khung chữ cao hơn nét chữ một chút nên hai dòng sát nhau chạm nhẹ vẫn là bình thường
    if (width > 2 && height > Math.min(a.bottom - a.top, b.bottom - b.top) * 0.35) found.add(a.text + ' | ' + b.text);
  }));
  return [...found];
})()`);
