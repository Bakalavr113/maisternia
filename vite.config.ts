import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pomichnyk } from './scripts/pomichnyk-dev.ts';
export default defineConfig({ plugins: [react(), pomichnyk(), viteSingleFile()], build: { chunkSizeWarningLimit: 4000 } });
