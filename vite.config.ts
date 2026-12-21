import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pomichnyk } from './scripts/pomichnyk-dev.ts';
import { kataloh } from './scripts/kataloh-dev.ts';
export default defineConfig({ test: { include: ['src/**/*.test.ts'] }, plugins: [react(), pomichnyk(), kataloh(), viteSingleFile()], build: { chunkSizeWarningLimit: 4000 } });
