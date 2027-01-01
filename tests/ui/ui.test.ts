/** Giao diện chạy được trên trình duyệt thật: đăng nhập, mở từng trang, chatbot, sáng/tối, trên máy tính và điện thoại. */

import assert from 'node:assert/strict';
import { beforeEach, describe } from 'node:test';
import type { Page } from 'playwright-core';
import { MomentModel } from '../../src/db/models.ts';
import { addMatch, addMember, owes, PASSWORD, TEAM_CODE } from '../helpers.ts';
import { DESKTOP, NARROW_PHONE, overlappingText, PHONE, textOffScreen, useBrowser } from './browser.ts';

const { app, testOnWeb } = useBrowser();

// Tên bịa. Ảnh chụp lúc hỏng được đính kèm công khai trên GitHub nên không dùng tên thật của anh em.
const NAMES = ['Nguyễn Hoàng Phương Nam', 'Trần Văn Bốn', 'Lê Quốc Khánh', 'Phạm Minh Trí', 'Hoàng Gia Bảo', 'Vũ Đức Thịnh', 'Đặng Tuấn Kiệt'];
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

beforeEach(async () => {
  await Promise.all(NAMES.map((name, i) =>
    addMember(`p_${i + 1}`, `cauthu${i + 1}`, { name, nickname: name.split(' ').slice(-2).join(' '), number: i + 1 })));
  const playerStats = NAMES.map((_, i) => ({ playerId: `p_${i + 1}`, isStarter: true, rating: 8.5 - i * 0.4, goals: i === 0 ? 2 : 0, assists: i === 1 ? 1 : 0 }));
  await addMatch('m_1', NAMES.map((name, i) => owes(`p_${i + 1}`, name)), {
    time: '20:45', opponent: 'FC Hàng Xóm Láng Giềng', homeScore: 3, awayScore: 1, result: 'WIN', playerStats
  });
  await MomentModel.create({ id: 'mo_1', title: 'Trận cầu cuối năm', date: '2026-09-10', media: [{ url: PIXEL }] });
  const treasurer = await app.login('treasurer');
  const items = [{ playerId: 'p_1', amount: 500_000 }, { playerId: 'p_2', amount: 12_500_000 }]; // Số dài để thử chỗ chật
  const topUp = await app.call('POST', '/api/funds/topup', { items }, treasurer);
  assert.equal(topUp.status, 200);
  await app.login('viewer'); // Đặt Mã đội
});

const landing = (page: Page) => page.locator('#landing');

async function submitAccount(page: Page, password: string): Promise<void> {
  await page.locator('#player-login-user').fill('cauthu1');
  await page.locator('#player-login-pass').fill(password);
  await page.locator('#player-login-form [type=submit]').click();
}

async function logIn(page: Page): Promise<void> {
  await page.locator('#landing-login-btn').click();
  await page.locator('#login-tab-player').click();
  await submitAccount(page, PASSWORD);
  await page.locator('#tab-dashboard').waitFor();
  await page.locator('#player-login-modal').waitFor({ state: 'hidden' });
}

describe('Đăng nhập', () => {
  testOnWeb('tài khoản riêng: sai mật khẩu thì báo lỗi, đúng thì vào được và tải lại trang vẫn còn', DESKTOP, async page => {
    await page.locator('#landing-login-btn').click();
    await page.locator('#login-tab-player').click();
    await submitAccount(page, 'sai-mat-khau');
    await page.locator('#player-login-error', { hasText: /\S/ }).waitFor();
    assert.equal(await landing(page).isVisible(), true, 'sai mật khẩu mà vẫn vào được');

    await submitAccount(page, PASSWORD);
    await page.locator('#tab-dashboard', { hasText: 'Phương Nam' }).waitFor();
    await page.reload();
    await page.locator('#tab-dashboard', { hasText: 'Phương Nam' }).waitFor();
    assert.equal(await landing(page).isVisible(), false);
  });

  testOnWeb('Mã đội: vào được, đăng xuất thì về trang giới thiệu', DESKTOP, async page => {
    await page.locator('#landing-login-btn').click();
    await page.locator('#management-pin-input').fill(TEAM_CODE);
    await page.locator('#submit-management-pin-btn').click();
    await page.locator('#tab-dashboard').waitFor();
    await page.locator('#auth-logout-btn').click();
    await landing(page).waitFor();
    assert.equal(await page.locator('#tab-dashboard').isVisible(), false);
  });
});

describe('Mở từng trang', () => {
  /** Mỗi trang và một nội dung phải thấy, để biết trang không chỉ mở ra mà còn có dữ liệu. */
  const TABS = {
    matches: 'FC Hàng Xóm Láng Giềng',
    players: 'Phương Nam',
    moments: 'Trận cầu cuối năm',
    awards: 'Phương Nam',
    tactics: /\S/,
    weather: '27°',
    funds: '500.000',
    dashboard: 'Phương Nam'
  };

  for (const [device, options] of Object.entries({ 'máy tính': DESKTOP, 'điện thoại': PHONE, 'điện thoại hẹp': NARROW_PHONE })) {
    testOnWeb(`trên ${device}: trang nào cũng có nội dung, chữ không đè nhau hay tràn khỏi màn hình`, options, async page => {
      await logIn(page);
      for (const [tab, content] of Object.entries(TABS)) {
        const button = page.locator(tab === 'funds' ? '#btn-open-funds' : `#tab-btn-${tab}`);
        if (!await button.isVisible()) await page.locator('#tab-more-toggle').click(); // Trang phụ trên điện thoại
        await button.click();
        await page.locator(`#tab-${tab}`, { hasText: content }).waitFor();
        await page.evaluate('document.fonts.ready.then(() => undefined)');
        assert.deepEqual(await textOffScreen(page), [], `trang ${tab} có chữ tràn khỏi màn hình`);
        assert.deepEqual(await overlappingText(page), [], `trang ${tab} có chữ đè lên nhau`);
      }
    });
  }
});

describe('Trợ lý chatbot', () => {
  const background = (page: Page) =>
    page.evaluate<string>('getComputedStyle(document.querySelector(".assistant-body")).backgroundImage');

  testOnWeb('trên máy tính: trả lời đúng số dư, phóng to thì đổi ảnh nền, Esc thì đóng', DESKTOP, async page => {
    await logIn(page);
    await page.locator('.assistant-robot').click();
    await page.locator('.assistant-topic', { hasText: 'Số dư quỹ' }).click();
    await page.locator('.assistant-reply', { hasText: '500.000đ' }).waitFor();

    assert.match(await background(page), /assistant-bg-(?!expanded)/);
    await page.locator('.assistant [data-do=expand]').click();
    assert.match(await background(page), /assistant-bg-expanded/);
    await page.keyboard.press('Escape');
    await page.locator('.assistant-panel').waitFor({ state: 'hidden' });
  });

  testOnWeb('trên điện thoại: vừa bề ngang, không che thanh menu, nút Back thì đóng', PHONE, async page => {
    await logIn(page);
    await page.locator('.assistant-robot').click();
    const panel = page.locator('.assistant-panel');
    await panel.waitFor();
    const box = (await panel.boundingBox())!;
    const navbar = (await page.locator('.navbar').boundingBox())!;
    assert.deepEqual([box.x, box.width], [0, PHONE.viewport.width]);
    assert.ok(box.y >= navbar.y + navbar.height - 1, 'khung chat che thanh menu');
    assert.equal(await page.locator('.assistant [data-do=expand]').isVisible(), false);
    assert.deepEqual(await textOffScreen(page), []);
    await page.goBack();
    await panel.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#tab-dashboard').isVisible(), true);
  });
});

describe('Giao diện sáng/tối', () => {
  testOnWeb('đổi được và vẫn nhớ sau khi tải lại trang', DESKTOP, async page => {
    await logIn(page);
    const backdrop = () => page.evaluate<string>('getComputedStyle(document.body).backgroundColor');
    const dark = await backdrop();
    await page.locator('#theme-toggle-btn').click();
    await page.waitForFunction(`getComputedStyle(document.body).backgroundColor !== ${JSON.stringify(dark)}`);
    await page.reload();
    await page.locator('#tab-dashboard').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    assert.notEqual(await backdrop(), dark);
  });
});
