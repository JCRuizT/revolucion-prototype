/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // DIS-01: instalable como acceso directo.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['iconos/favicon.png', 'marca/*.png'],
      manifest: {
        name: 'Revolución Motors, gestión del taller',
        short_name: 'Revolución Motors',
        description: 'Gestión del taller de Revolución Motors',
        lang: 'es-CO',
        start_url: '/',
        display: 'standalone',
        theme_color: '#065682',
        background_color: '#F0F2F5',
        icons: [
          { src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    include: ['pruebas/**/*.test.ts'],
    environment: 'node',
  },
})
