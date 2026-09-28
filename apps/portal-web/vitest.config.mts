import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 与 tsconfig.json 的 paths 保持一致，让被测模块里的 `@/` 导入在测试中也能解析
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
