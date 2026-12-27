import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    // The runtime helpers import `useRuntimeConfig` from #imports, which Nitro provides. The tests give them a stand-in.
    alias: { '#imports': fileURLToPath(new URL('./test/imports.ts', import.meta.url)) },
  },
  test: { include: ['test/**/*.test.ts'] },
})
