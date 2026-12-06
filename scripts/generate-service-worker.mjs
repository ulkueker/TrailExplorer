import {
  readdir,
  readFile,
  writeFile
} from 'node:fs/promises'

import path from 'node:path'

import { createHash } from 'node:crypto'

const distDirectory = path.resolve('dist')

const assetsDirectory = path.join(
  distDirectory,
  'assets'
)

async function collectFiles(directory) {

  const entries = await readdir(directory, {
    withFileTypes: true
  })

  const files = []

  for (const entry of entries) {

    const fullPath = path.join(
      directory,
      entry.name
    )

    if (entry.isDirectory()) {

      files.push(
        ...await collectFiles(fullPath)
      )

    } else if (entry.isFile()) {

      files.push(fullPath)

    }

  }

  return files

}

// ==========================================
// COLLECT APPLICATION SHELL
// ==========================================

const assetFiles = await collectFiles(
  assetsDirectory
)

const shellFiles = [

  path.join(distDirectory, 'index.html'),

  path.join(distDirectory, 'images', 'gelidonya.jpeg'),

  ...assetFiles

].sort()

const urls = shellFiles.map(file =>

  '/' + path.relative(
    distDirectory,
    file
  ).split(path.sep).join('/')

)

// ==========================================
// CREATE BUILD VERSION
// ==========================================

const hash = createHash('sha256')

hash.update(
  await readFile(
    new URL(import.meta.url)
  )
)

let totalBytes = 0

for (const file of shellFiles) {

  const content = await readFile(file)

  hash.update(
    path.relative(distDirectory, file)
  )

  hash.update(content)

  totalBytes += content.byteLength

}

const version = hash.digest('hex').slice(0, 16)

const cacheName =
  `trailexplorer-shell-${version}`

// ==========================================
// SERVICE WORKER SOURCE
// ==========================================

const worker = `
const CACHE_NAME = ${JSON.stringify(cacheName)}

const CACHE_PREFIX = 'trailexplorer-shell-'

const SHELL_FILES = ${JSON.stringify(urls, null, 2)}

const SHELL_PATHS = new Set(SHELL_FILES)

// ==========================================
// INSTALL
// ==========================================

self.addEventListener('install', event => {

  event.waitUntil((async () => {

    const cache = await caches.open(CACHE_NAME)

    const requests = SHELL_FILES.map(url =>

      new Request(url, {
        cache: 'reload'
      })

    )

    await cache.addAll(requests)

    console.log(
      'TrailExplorer application shell cached:',
      CACHE_NAME
    )

  })())

})

// ==========================================
// ACTIVATE
// ==========================================

self.addEventListener('activate', event => {

  event.waitUntil((async () => {

    const names = await caches.keys()

    await Promise.all(

      names

        .filter(name =>
          name.startsWith(CACHE_PREFIX) &&
          name !== CACHE_NAME
        )

        .map(name => caches.delete(name))

    )

    console.log(
      'TrailExplorer Service Worker active:',
      CACHE_NAME
    )

  })())

})

// ==========================================
// FETCH
// ==========================================

self.addEventListener('fetch', event => {

  const request = event.request

  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // External maps and APIs remain untouched.

  if (url.origin !== self.location.origin) {
    return
  }

  // Application entry point.

  if (
    request.mode === 'navigate' &&
    (
      url.pathname === '/' ||
      url.pathname === '/index.html'
    )
  ) {

    event.respondWith((async () => {

      const cache = await caches.open(CACHE_NAME)

      const cached = await cache.match('/index.html')

      return cached || fetch(request)

    })())

    return

  }

  // Versioned JavaScript, CSS and build assets.

  if (SHELL_PATHS.has(url.pathname)) {

    event.respondWith((async () => {

      const cache = await caches.open(CACHE_NAME)

      const cached = await cache.match(
        url.pathname
      )

      return cached || fetch(request)

    })())

  }

})
`

await writeFile(

  path.join(distDirectory, 'sw.js'),

  worker,

  'utf8'

)

console.log('')

console.log('SERVICE WORKER GENERATED')

console.log('Cache name:', cacheName)

console.log('Cached files:', urls.length)

console.log(
  'Application shell size:',
  (totalBytes / 1024).toFixed(2),
  'KB'
)

console.table(urls)
