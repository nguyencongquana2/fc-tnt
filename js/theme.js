/**
 * FC TNT - Giao diện sáng/tối (js/theme.js)
 * Đặt data-theme="light" trên <html>; mặc định là tối. Màu nằm trong CSS dạng light-dark(sáng, tối).
 * Lựa chọn lưu trên từng máy. Đoạn script nhỏ trong <head> của index.html áp lại trước khi trang được vẽ.
 */

const STORAGE_KEY = 'tnt_theme';
const THEME_COLORS = { light: '#eef2f6', dark: '#0f172a' };
const root = document.documentElement;

const currentTheme = () => (root.dataset.theme === 'light' ? 'light' : 'dark');

function render() {
  const theme = currentTheme();
  const label = theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng';
  const button = document.getElementById('theme-toggle-btn');
  button?.setAttribute('title', label);
  button?.setAttribute('aria-label', label);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

function applyTheme(theme) {
  if (theme === 'light') root.dataset.theme = 'light';
  else delete root.dataset.theme;
  render();
}

document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
  const next = currentTheme() === 'light' ? 'dark' : 'light';
  applyTheme(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch (err) {
    console.warn('[Theme] Không lưu được lựa chọn giao diện:', err.message);
  }
});

// Đổi ở tab này thì các tab khác đổi theo
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY) applyTheme(event.newValue);
});

render();
