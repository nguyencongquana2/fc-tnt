import js from '@eslint/js';
import globals from 'globals';

const shared = {
  ...js.configs.recommended.rules,
  'no-empty': ['error', { allowEmptyCatch: false }],
  'no-useless-assignment': 'off', // Khai báo giá trị mặc định rồi gán lại theo nhánh là cách viết quen thuộc ở đây
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }]
};

export default [
  { ignores: ['dist/', 'node_modules/', '.cache/'] },
  {
    // Giao diện: mọi file được nạp như ES module nên biến dùng chéo file phải đi qua window hoặc window.TNT.
    files: ['js/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, io: 'readonly' }
    },
    rules: shared
  },
  {
    // Dùng chung cho cả trình duyệt lẫn máy chủ.
    files: ['utils/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...globals.browser, ...globals.node } },
    rules: shared
  },
  {
    files: ['*.js', 'models/**/*.js', 'scripts/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: globals.node },
    rules: shared
  },
  {
    files: ['*.mjs', 'src/**/*.js', 'tests/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.node },
    rules: shared
  }
];
