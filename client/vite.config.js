import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const API_PROXY_TARGET = 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '^/api(?:/|\\?|$)': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
        rewrite: (path) => {
          const strippedPath = path.replace(/^\/api(?=\/|\?|$)/, '')
          if (!strippedPath) {
            return '/'
          }
          return strippedPath.startsWith('/') ? strippedPath : `/${strippedPath}`
        },
      },
    },
  },
})
