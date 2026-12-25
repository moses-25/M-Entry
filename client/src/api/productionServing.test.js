import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_API_BASE_URL, normalizeApiBaseUrl } from './config.js'

function readClientFile(relativePath) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf8')
}

const dockerfile = readClientFile('Dockerfile')
const nginxConf = readClientFile('nginx.conf')
const dockerignore = readClientFile('.dockerignore')
const compose = readFileSync(new URL('../../../compose.yaml', import.meta.url), 'utf8')

test('production build bakes a public API base URL and excludes local env files', () => {
  assert.equal(DEFAULT_API_BASE_URL, '/api')
  assert.equal(normalizeApiBaseUrl(undefined), '/api')
  assert.equal(
    normalizeApiBaseUrl('https://api.example.com/m-entry'),
    'https://api.example.com/m-entry',
  )
  assert.match(dockerfile, /ARG VITE_API_BASE_URL=\/api/)
  assert.match(dockerfile, /RUN npm run build/)
  assert.match(dockerfile, /FROM nginxinc\/nginx-unprivileged:1\.27-alpine AS production/)
  assert.match(dockerfile, /COPY --from=build \/app\/dist \/usr\/share\/nginx\/html/)
  assert.match(dockerignore, /^\.env$/m)
  assert.match(dockerignore, /^\.env\.\*$/m)
})

test('production Nginx config serves SPA deep links with explicit cache boundaries', () => {
  assert.match(nginxConf, /listen 8080;/)
  assert.match(nginxConf, /location = \/index\.html \{\s*try_files \$uri =404;\s*add_header Cache-Control "no-cache, no-store, must-revalidate";/m)
  assert.match(nginxConf, /location \^~ \/assets\/ \{\s*try_files \$uri =404;\s*add_header Cache-Control "public, max-age=31536000, immutable";/m)
  assert.match(nginxConf, /location \/ \{\s*try_files \$uri \$uri\/ \/index\.html;\s*\}/m)
})

test('production Nginx proxies only the /api path prefix to the Compose API service', () => {
  assert.match(nginxConf, /location = \/api \{\s*proxy_pass http:\/\/api:8000\/;/m)
  assert.match(nginxConf, /location \^~ \/api\/ \{\s*proxy_pass http:\/\/api:8000\/;/m)
  const proxyDirectives = nginxConf.match(/^\s*proxy_pass\s+[^;]+;/gm) ?? []
  assert.equal(proxyDirectives.length, 2)
  assert.ok(proxyDirectives.every((line) => line.trim() === 'proxy_pass http://api:8000/;'))
})

test('Compose frontend profile uses the production target and build-time API URL', () => {
  assert.match(compose, /target: production\s*args:\s*VITE_API_BASE_URL: "\$\{VITE_API_BASE_URL:-\/api\}"/m)
  assert.match(compose, /127\.0\.0\.1:\$\{FRONTEND_PORT:-8080\}:8080/)
})
