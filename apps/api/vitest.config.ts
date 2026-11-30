import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    // Os testes de integração compartilham o mesmo banco: rodamos um arquivo por vez.
    fileParallelism: false,
  },
});
