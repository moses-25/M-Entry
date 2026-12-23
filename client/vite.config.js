import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const DEFAULT_API_PROXY_TARGET = 'http://127.0.0.1:8000'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'DEV_')
  const apiProxyTarget = env.DEV_API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET
  const hmrClientPort = Number.parseInt(env.DEV_HMR_CLIENT_PORT ?? '', 10)
  const hmr =
    Number.isInteger(hmrClientPort) && hmrClientPort > 0
      ? { clientPort: hmrClientPort }
      : undefined

  return {
    plugins: [react(), tailwindcss()],
    server: {
      hmr,
      proxy: {
        '^/api(?:/|\\?|$)': {
          target: apiProxyTarget,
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
  }
})
