/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Served from GitHub Pages at https://niphm.github.io/saltmarsh/.
export default defineConfig({
  base: '/saltmarsh/',
  plugins: [svelte()],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
