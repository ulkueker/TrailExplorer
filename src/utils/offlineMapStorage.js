// ==========================================
// TRAILEXPLORER - OFFLINE MAP STORAGE
// ==========================================

export const MAP_CACHE_NAME =
  'trailexplorer-maps-v1'

export const OFFLINE_REGION = {

  id: 'gelidonya',

  name: 'Korsan Koyu – Gelidonya Feneri',

  location: 'Kumluca, Antalya',

  url: '/offline-maps/gelidonya.geojson',

  features: 121,

  roads: 25,

  points: 34,

  estimatedBytes: 73501

}

// ==========================================
// CACHE API SUPPORT
// ==========================================

function requireCacheStorage() {

  if (
    !window.isSecureContext ||
    !('caches' in window)
  ) {

    throw new Error(
      'Tarayıcınız Cache API özelliğini desteklemiyor.'
    )

  }

  return window.caches

}

// ==========================================
// VALIDATE MAP DATA
// ==========================================

function validateRegionData(data) {

  if (

    data?.type !== 'FeatureCollection' ||

    data.metadata?.regionId !==
      OFFLINE_REGION.id ||

    !Array.isArray(data.features) ||

    data.features.length === 0

  ) {

    throw new Error(
      'Geçersiz vektör harita verisi.'
    )

  }

  const bounds = data.metadata.requestedBounds

  if (

    !bounds ||

    ![
      bounds.south,
      bounds.west,
      bounds.north,
      bounds.east
    ].every(Number.isFinite) ||

    bounds.south >= bounds.north ||

    bounds.west >= bounds.east

  ) {

    throw new Error(
      'Harita bölgesi sınırları geçersiz.'
    )

  }

  return data

}

// ==========================================
// READ AND VALIDATE RESPONSE
// ==========================================

async function readMapResponse(response) {

  if (!response.ok) {

    throw new Error(
      `Harita isteği başarısız: HTTP ${response.status}`
    )

  }

  const text = await response.text()

  const data = validateRegionData(
    JSON.parse(text)
  )

  return {

    data,

    bytes: new TextEncoder()
      .encode(text).byteLength

  }

}

// ==========================================
// GET DOWNLOADED REGION STATUS
// ==========================================

export async function getRegionStatus() {

  const storage = requireCacheStorage()

  const cached = await storage.match(

    OFFLINE_REGION.url,

    {
      cacheName: MAP_CACHE_NAME
    }

  )

  if (!cached) {

    return {

      downloaded: false,

      bytes: 0,

      features: 0

    }

  }

  const result =
    await readMapResponse(cached)

  return {

    downloaded: true,

    bytes: result.bytes,

    features: result.data.features.length

  }

}

// ==========================================
// DOWNLOAD REGION
// ==========================================

export async function downloadRegion() {

  const storage = requireCacheStorage()

  const response = await fetch(

    OFFLINE_REGION.url,

    {

      cache: 'no-store',

      signal: AbortSignal.timeout(30000)

    }

  )

  // Clone before reading response body.

  const cacheResponse = response.clone()

  const result =
    await readMapResponse(response)

  const cache = await storage.open(
    MAP_CACHE_NAME
  )

  await cache.put(

    OFFLINE_REGION.url,

    cacheResponse

  )

  const verified = await getRegionStatus()

  if (

    !verified.downloaded ||

    verified.bytes !== result.bytes ||

    verified.features !==
      result.data.features.length

  ) {

    throw new Error(
      'Harita kaydı doğrulanamadı.'
    )

  }

  return verified

}

// ==========================================
// DELETE DOWNLOADED REGION
// ==========================================

export async function deleteRegion() {

  const storage = requireCacheStorage()

  const cache = await storage.open(
    MAP_CACHE_NAME
  )

  await cache.delete(
    OFFLINE_REGION.url
  )

  return getRegionStatus()

}

// ==========================================
// LOAD MAP - CACHE FIRST
// ==========================================

export async function loadRegionMap(
  { signal } = {}
) {

  try {

    const storage = requireCacheStorage()

    const cached = await storage.match(

      OFFLINE_REGION.url,

      {
        cacheName: MAP_CACHE_NAME
      }

    )

    if (cached) {

      const result =
        await readMapResponse(cached)

      signal?.throwIfAborted()

      return {

        ...result,

        source: 'cache'

      }

    }

  } catch (error) {

    if (signal?.aborted) {
      signal.throwIfAborted()
    }

    console.warn(
      'Map cache unavailable:',
      error.message
    )

  }

  signal?.throwIfAborted()

  // If no downloaded region exists,
  // load the preview from the local server.

  const response = await fetch(

    OFFLINE_REGION.url,

    { signal }

  )

  const result =
    await readMapResponse(response)

  return {

    ...result,

    source: 'network'

  }

}

// ==========================================
// STORAGE ESTIMATE
// ==========================================

export async function getStorageEstimate() {

  try {

    if (!navigator.storage?.estimate) {
      return null
    }

    const estimate =
      await navigator.storage.estimate()

    return {

      usage: estimate.usage ?? 0,

      quota: estimate.quota ?? 0

    }

  } catch {

    return null

  }

}

// ==========================================
// FORMAT FILE SIZE
// ==========================================

export function formatMapBytes(bytes) {

  if (
    !Number.isFinite(bytes) ||
    bytes < 0
  ) {
    return '—'
  }

  if (bytes < 1024) {

    return `${bytes} B`

  }

  if (bytes < 1024 * 1024) {

    return `${(bytes / 1024).toFixed(2)} KB`

  }

  if (bytes < 1024 * 1024 * 1024) {

    return `${(
      bytes / (1024 * 1024)
    ).toFixed(2)} MB`

  }

  return `${(
    bytes / (1024 * 1024 * 1024)
  ).toFixed(2)} GB`

}

// ==========================================
// LOAD DOWNLOADED REGION - CACHE ONLY
// No network fallback
// ==========================================

export async function loadDownloadedRegion() {

  const storage = requireCacheStorage()

  const cached = await storage.match(

    OFFLINE_REGION.url,

    {
      cacheName: MAP_CACHE_NAME
    }

  )

  if (!cached) {

    throw new Error('OFFLINE_MAP_NOT_DOWNLOADED')

  }

  const result = await readMapResponse(cached)

  return {

    ...result,

    source: 'cache'

  }

}