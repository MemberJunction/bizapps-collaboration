import { defineConfig } from 'vitest/config';

// Inline @mj-biz-apps/tasks-ng* so Vite resolves extensionless ESM imports emitted by ngc.
export default defineConfig({
  test: {
    server: { deps: { inline: [/@mj-biz-apps\/tasks-ng/] } },
  },
});
