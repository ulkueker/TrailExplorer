import {
  loadDownloadedRegion,
  OFFLINE_REGION
} from './offlineMapStorage.js'

export const TRAIL_CACHE_NAME =
  'trailexplorer-trails-v1'

const TRAIL_PREFIX = '/offline-trails/'

// CACHE STORAGE

function requireCacheStorage() {

  if (
    !window.isSecureContext ||
    !('caches' in window)
  ) {
    throw new Error('Cache API desteklenmiyor.')
  }

  return window.caches

}

// ROUTE ID VALIDATION

function validateId(id) {

  if (
    typeof id !== 'string' ||
    !/^db-[1-9]\d*$/.test(id)
  ) {
    throw new Error('Geçersiz rota kimliği.')
  }

  return id

}

function getTrailKey(id) {

  return `${TRAIL_PREFIX}${validateId(id)}.json`

}

// ROUTE VALIDATION

function validateTrail(trail, bounds = null) {

  validateId(trail?.id)

  if (
    !Number.isSafeInteger(trail.databaseId) ||
    trail.id !== `db-${trail.databaseId}` ||
    typeof trail.name !== 'string' ||
    !trail.name.trim() ||
    !Array.isArray(trail.coordinates) ||
    trail.coordinates.length < 2 ||
    trail.coordinates.length > 50000
  ) {
    throw new Error('Geçersiz rota verisi.')
  }

  for (const point of trail.coordinates) {

    if (!Array.isArray(point)) {
      throw new Error('Geçersiz koordinat biçimi.')
    }

    const [lat, lon] = point

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      throw new Error('Geçersiz rota koordinatı.')
    }

    if (
      bounds &&
      (
        lat < bounds.south ||
        lat > bounds.north ||
        lon < bounds.west ||
        lon > bounds.east
      )
    ) {
      throw new Error(
        'Rota indirilen Gelidonya haritasının sınırları dışında.'
      )
    }

  }

  const first = trail.coordinates[0]

  const hasMovement = trail.coordinates.some(
    point =>
      point[0] !== first[0] ||
      point[1] !== first[1]
  )

  if (!hasMovement) {
    throw new Error('Rota hareket içermiyor.')
  }

  return trail

}

// CREATE OFFLINE RECORD

export function createOfflineTrailRecord(
  trail,
  bounds
) {

  if (
    !bounds ||
    ![
      bounds.south,
      bounds.north,
      bounds.west,
      bounds.east
    ].every(Number.isFinite) ||
    bounds.south >= bounds.north ||
    bounds.west >= bounds.east
  ) {
    throw new Error('Geçersiz harita sınırları.')
  }

  validateTrail(trail, bounds)

  return {

    version: 1,

    regionId: OFFLINE_REGION.id,

    downloadedAt: new Date().toISOString(),

    trail: JSON.parse(JSON.stringify(trail))

  }

}

// READ SAVED RECORD

async function readRecord(response) {

  if (!response?.ok) {
    throw new Error('Çevrimdışı rota okunamadı.')
  }

  const record = await response.json()

  if (
    record.version !== 1 ||
    record.regionId !== OFFLINE_REGION.id ||
    typeof record.downloadedAt !== 'string'
  ) {
    throw new Error('Geçersiz çevrimdışı rota kaydı.')
  }

  validateTrail(record.trail)

  return record

}

// GET ONE OFFLINE ROUTE

export async function getOfflineTrail(id) {

  const cache = await requireCacheStorage()
    .open(TRAIL_CACHE_NAME)

  const response = await cache.match(
    getTrailKey(id)
  )

  if (!response) return null

  const record = await readRecord(response)

  if (record.trail.id !== id) {
    throw new Error('Rota kimliği eşleşmiyor.')
  }

  return record

}

// DOWNLOAD ROUTE

export async function saveOfflineTrail(trail) {

  let region

  try {

    region = await loadDownloadedRegion()

  } catch (error) {

    if (
      error.message === 'OFFLINE_MAP_NOT_DOWNLOADED'
    ) {
      throw new Error(
        'Önce Gelidonya çevrimdışı haritasını indir.', { cause: error }
      )
    }

    throw error

  }

  const record = createOfflineTrailRecord(

    trail,

    region.data.metadata.requestedBounds

  )

  const cache = await requireCacheStorage()
    .open(TRAIL_CACHE_NAME)

  await cache.put(

    getTrailKey(trail.id),

    new Response(JSON.stringify(record), {

      headers: {
        'Content-Type': 'application/json; charset=utf-8'
      }

    })

  )

  const verified = await getOfflineTrail(trail.id)

  if (
    !verified ||
    verified.trail.coordinates.length !==
      trail.coordinates.length
  ) {
    throw new Error('Rota kaydı doğrulanamadı.')
  }

  return verified

}

// LIST OFFLINE ROUTES

export async function listOfflineTrails() {

  const cache = await requireCacheStorage()
    .open(TRAIL_CACHE_NAME)

  const keys = await cache.keys()

  const records = []

  for (const key of keys) {

    if (
      !new URL(key.url).pathname.startsWith(
        TRAIL_PREFIX
      )
    ) continue

    try {

      const response = await cache.match(key)

      const record = await readRecord(response)

      if (
        new URL(key.url).pathname !==
        getTrailKey(record.trail.id)
      ) {
        throw new Error('Rota kimliği eşleşmiyor.')
      }

      records.push(record)

    } catch (error) {

      console.warn(
        '[OFFLINE TRAILS]',
        error.message
      )

    }

  }

  return records.sort((a, b) =>
    b.downloadedAt.localeCompare(a.downloadedAt)
  )

}

// DELETE OFFLINE ROUTE

export async function deleteOfflineTrail(id) {

  const cache = await requireCacheStorage()
    .open(TRAIL_CACHE_NAME)

  return cache.delete(getTrailKey(id))

}