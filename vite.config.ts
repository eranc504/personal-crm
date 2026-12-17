/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'CRM אישי',
        short_name: 'CRM',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: base,
        shortcuts: [
          { name: 'איש קשר חדש', short_name: 'איש קשר', url: `${base}?action=new-contact`, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'תיעוד מהיר', short_name: 'תיעוד', url: `${base}?action=quick-log`, icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
        scope: base,
        background_color: '#f7f4ee',
        theme_color: '#14213d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test-setup.ts'] },
});
