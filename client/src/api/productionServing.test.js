import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_API_BASE_URL, normalizeApiBaseUrl } from './config.js'

function readClientFile(relativePath) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf8')
}

function readClientBuffer(relativePath) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url))
}

function readRepoFile(relativePath) {
  return readFileSync(new URL(`../../../${relativePath}`, import.meta.url), 'utf8')
}

const dockerfile = readClientFile('Dockerfile')
const nginxConf = readClientFile('nginx.conf')
const dockerignore = readClientFile('.dockerignore')
const compose = readRepoFile('compose.yaml')
const prodCompose = readRepoFile('docker-compose.prod.yml')
const backendDockerfile = readRepoFile('server/Dockerfile')
const dockerWorkflow = readRepoFile('.github/workflows/docker-publish.yml')
const renderBlueprint = readRepoFile('render.yaml')
const envExample = readClientFile('.env.example')
const indexHtml = readClientFile('index.html')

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
  assert.match(dockerfile, /COPY --chown=nginx:nginx nginx\.conf \/etc\/nginx\/templates\/default\.conf\.template/)
  assert.match(dockerfile, /ENV PORT=8080 \\\s*\n\s*API_UPSTREAM=http:\/\/api:8000/)
  assert.match(dockerignore, /^\.env$/m)
  assert.match(dockerignore, /^\.env\.\*$/m)
})

test('production Nginx config serves SPA deep links with explicit cache boundaries', () => {
  assert.match(nginxConf, /listen \$\{PORT\};/)
  assert.match(nginxConf, /location = \/index\.html \{\s*try_files \$uri =404;\s*add_header Cache-Control "no-cache, no-store, must-revalidate";/m)
  assert.match(nginxConf, /location \^~ \/assets\/ \{\s*try_files \$uri =404;\s*add_header Cache-Control "public, max-age=31536000, immutable";/m)
  assert.match(nginxConf, /location \/ \{\s*try_files \$uri \$uri\/ \/index\.html;\s*\}/m)
})

test('production Nginx proxies only the /api path prefix to the configured API upstream', () => {
  assert.match(nginxConf, /location = \/api \{\s*proxy_pass \$\{API_UPSTREAM\}\/;/m)
  assert.match(nginxConf, /location \^~ \/api\/ \{\s*proxy_pass \$\{API_UPSTREAM\}\/;/m)
  const proxyDirectives = nginxConf.match(/^\s*proxy_pass\s+[^;]+;/gm) ?? []
  assert.equal(proxyDirectives.length, 2)
  assert.ok(proxyDirectives.every((line) => line.trim() === 'proxy_pass ${API_UPSTREAM}/;'))
})

test('Compose frontend profile uses the production target and build-time API URL', () => {
  assert.match(compose, /target: production\s*args:\s*VITE_API_BASE_URL: "\$\{VITE_API_BASE_URL:-\/api\}"/m)
  assert.match(compose, /127\.0\.0\.1:\$\{FRONTEND_PORT:-8080\}:8080/)
})

test('development Compose keeps the backend reload target', () => {
  assert.match(compose, /context: \.\/server\s*dockerfile: Dockerfile\s*target: development/m)
})

test('backend production image supports dynamic ports and runs without reload', () => {
  assert.match(backendDockerfile, /FROM base AS production/)
  assert.match(backendDockerfile, /--port \\"\$\{PORT:-8000\}\\"/)
  assert.match(backendDockerfile, /USER app/)
  assert.doesNotMatch(backendDockerfile.split('FROM base AS production')[1], /--reload/)
})

test('production Compose pulls GHCR images and contains no local build contexts', () => {
  assert.match(prodCompose, /BACKEND_IMAGE:-ghcr\.io\/moses-25\/m-entry-backend/)
  assert.match(prodCompose, /FRONTEND_IMAGE:-ghcr\.io\/moses-25\/m-entry-frontend/)
  assert.doesNotMatch(prodCompose, /^\s*build:/m)
  assert.match(prodCompose, /ENVIRONMENT: "production"/)
  assert.match(prodCompose, /DEBUG: "false"/)
})

test('Docker workflow validates pull requests without publishing production images', () => {
  assert.match(dockerWorkflow, /pull_request:\s*\n\s*branches:\s*\n\s*- main/)
  assert.match(dockerWorkflow, /push:\s*\n\s*branches:\s*\n\s*- main\s*\n\s*tags:\s*\n\s*- ['"]v\*\.\*\.\*['"]/)
  assert.match(dockerWorkflow, /packages: write/)
  assert.match(dockerWorkflow, /if: github\.event_name != 'pull_request'/)
  assert.match(dockerWorkflow, /push: \$\{\{ github\.event_name != 'pull_request' \}\}/)
  assert.match(dockerWorkflow, /load: \$\{\{ github\.event_name == 'pull_request' \}\}/)
  assert.match(dockerWorkflow, /type=sha,format=long,prefix=/)
  assert.match(dockerWorkflow, /type=semver,pattern=v\{\{version\}\}/)
  assert.match(dockerWorkflow, /type=raw,value=latest,enable=\{\{is_default_branch\}\}/)
  assert.match(dockerWorkflow, /flavor: \|\s*\n\s*latest=false/)
})

test('Render Static Site blueprint builds the Vite client and serves SPA deep links', () => {
  assert.match(renderBlueprint, /^\s*- type: web$/m)
  assert.match(renderBlueprint, /^\s*name: m-entry-frontend$/m)
  assert.match(renderBlueprint, /^\s*runtime: static$/m)
  assert.match(renderBlueprint, /^\s*rootDir: client$/m)
  assert.match(renderBlueprint, /^\s*buildCommand: npm ci && npm run build$/m)
  assert.match(renderBlueprint, /^\s*staticPublishPath: \.\/dist$/m)
  assert.match(
    renderBlueprint,
    /- type: rewrite\s*\n\s*source: \/\*\s*\n\s*destination: \/index\.html/,
  )
  assert.match(renderBlueprint, /- key: NODE_VERSION\s*\n\s*value: "22\.22\.0"/)
})

test('Render Static Site requires an explicit build-time API origin without hardcoding one', () => {
  assert.match(
    renderBlueprint,
    /- key: VITE_API_BASE_URL\s*\n\s*sync: false/,
  )
  const renderBlueprintWithoutComments = renderBlueprint
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n')
  assert.doesNotMatch(renderBlueprintWithoutComments, /VITE_API_BASE_URL\s*\n\s*value:/)
  assert.doesNotMatch(renderBlueprintWithoutComments, /https?:\/\//)
  assert.match(envExample, /^VITE_API_BASE_URL=\/api$/m)
  assert.match(envExample, /Render Static Site/)
})

function readMetaTags(html) {
  return [...html.matchAll(/<meta\b([^>]*)>/g)].map(([, attributes]) => {
    const tag = {}
    for (const [, key, value] of attributes.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) {
      tag[key] = value
    }
    return tag
  })
}

function getMetaContent(metaTags, attribute, key) {
  const matches = metaTags.filter((tag) => tag[attribute] === key)
  assert.equal(matches.length, 1, `Expected exactly one meta ${attribute}="${key}"`)
  return matches[0].content
}

function readJpegDimensions(buffer) {
  assert.equal(buffer.readUInt16BE(0), 0xffd8)
  let offset = 2
  while (offset < buffer.length) {
    assert.equal(buffer[offset], 0xff)
    while (buffer[offset] === 0xff) offset += 1
    const marker = buffer[offset]
    offset += 1
    if (marker === 0xd8 || marker === 0xd9) continue
    const length = buffer.readUInt16BE(offset)
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
    if (isStartOfFrame) {
      return {
        height: buffer.readUInt16BE(offset + 3),
        width: buffer.readUInt16BE(offset + 5),
      }
    }
    offset += length
  }
  throw new Error('JPEG dimensions not found')
}

test('static HTML exposes canonical SEO and social sharing metadata for the production site', () => {
  const metaTags = readMetaTags(indexHtml)
  const siteUrl = 'https://m-entry-frontend.onrender.com'
  const description =
    'M-Entry makes event discovery, ticket booking and event attendance simple. Discover events, book tickets and enjoy seamless event experiences.'
  const imageUrl = `${siteUrl}/m-entry-social-preview.jpg`

  const metaKeys = metaTags.flatMap((tag) => [
    tag.name ? `name:${tag.name}` : null,
    tag.property ? `property:${tag.property}` : null,
  ]).filter(Boolean)
  assert.equal(new Set(metaKeys).size, metaKeys.length, 'Duplicate meta tags found')

  const title = indexHtml.match(/<title>([^<]+)<\/title>/)?.[1]
  assert.ok(title)
  assert.match(title, /M-Entry/)
  const canonicalHref = indexHtml.match(/<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?>/)?.[1]
  assert.equal(canonicalHref, `${siteUrl}/`)

  assert.equal(getMetaContent(metaTags, 'name', 'description'), description)
  assert.equal(getMetaContent(metaTags, 'name', 'robots'), 'index, follow')

  assert.equal(getMetaContent(metaTags, 'property', 'og:type'), 'website')
  assert.equal(getMetaContent(metaTags, 'property', 'og:site_name'), 'M-Entry')
  assert.equal(getMetaContent(metaTags, 'property', 'og:title'), title)
  assert.equal(getMetaContent(metaTags, 'property', 'og:description'), description)
  assert.equal(getMetaContent(metaTags, 'property', 'og:url'), `${siteUrl}/`)
  assert.equal(getMetaContent(metaTags, 'property', 'og:locale'), 'en_US')
  assert.equal(getMetaContent(metaTags, 'property', 'og:image'), imageUrl)
  assert.equal(getMetaContent(metaTags, 'property', 'og:image:secure_url'), imageUrl)
  assert.equal(getMetaContent(metaTags, 'property', 'og:image:type'), 'image/jpeg')
  assert.ok(getMetaContent(metaTags, 'property', 'og:image:alt').length > 0)

  const imagePath = decodeURIComponent(new URL(imageUrl).pathname).replace(/^\//, '')
  assert.equal(imagePath, 'm-entry-social-preview.jpg')
  const imageBuffer = readClientBuffer(`public/${imagePath}`)
  const imageDimensions = readJpegDimensions(imageBuffer)
  assert.equal(
    getMetaContent(metaTags, 'property', 'og:image:width'),
    String(imageDimensions.width),
  )
  assert.equal(
    getMetaContent(metaTags, 'property', 'og:image:height'),
    String(imageDimensions.height),
  )
  assert.ok(imageBuffer.length < 300 * 1024, 'Social preview image should stay under 300 KB')

  assert.equal(getMetaContent(metaTags, 'name', 'twitter:card'), 'summary_large_image')
  assert.equal(getMetaContent(metaTags, 'name', 'twitter:title'), title)
  assert.equal(getMetaContent(metaTags, 'name', 'twitter:description'), description)
  assert.equal(getMetaContent(metaTags, 'name', 'twitter:image'), imageUrl)
  assert.equal(
    getMetaContent(metaTags, 'name', 'twitter:image:alt'),
    getMetaContent(metaTags, 'property', 'og:image:alt'),
  )

  assert.doesNotMatch(indexHtml, /localhost|127\.0\.0\.1/)
})
