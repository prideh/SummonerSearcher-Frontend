/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function apiOriginPreconnectPlugin(mode: string) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const rawBaseUrl = env.VITE_API_BASE_URL?.trim();
  let apiOrigin: string | null = null;
  if (rawBaseUrl) {
    try {
      const parsed = new URL(rawBaseUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        apiOrigin = parsed.origin;
      }
    } catch {
      apiOrigin = null;
    }
  }
  return {
    name: 'api-origin-preconnect',
    transformIndexHtml(html: string) {
      if (!apiOrigin) return html;
      const tags = [
        `    <link rel="dns-prefetch" href="${apiOrigin}" />`,
        `    <link rel="preconnect" href="${apiOrigin}" crossorigin />`,
      ].join('\n');
      return html.replace('</head>', `${tags}\n  </head>`);
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    apiOriginPreconnectPlugin(mode),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    exclude: ['**/node_modules/**', '**/dist/**', '**/tests/**'],
  },
}))
