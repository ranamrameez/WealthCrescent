import { fileURLToPath } from 'node:url';
import { build } from 'vite';

await build({
  configFile: false,
  build: {
    target: 'node24',
    minify: false,
    outDir: fileURLToPath(new URL('../../backend/dist/', import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('../src/services/finance/accountSummaryValuation.ts', import.meta.url)),
      formats: ['es'],
      fileName: () => 'account-summary-valuation.mjs',
    },
  },
});
