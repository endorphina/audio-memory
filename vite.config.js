import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Audio-Memory',
        short_name: 'Audio-Memory',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#2b6cb0',
        lang: 'de',
        icons: []
      },
      workbox: { globPatterns: ['**/*.{js,css,html,wasm}'] }
    })
  ]
});
