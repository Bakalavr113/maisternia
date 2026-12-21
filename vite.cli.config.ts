import { defineConfig } from 'vite';
export default defineConfig({ logLevel: 'error', build: { ssr: 'src/cli/shafa.ts', outDir: 'dist-cli', emptyOutDir: true, minify: false, rollupOptions: { output: { entryFileNames: 'shafa.mjs' } } } });
