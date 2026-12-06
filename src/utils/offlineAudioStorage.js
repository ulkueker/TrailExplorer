import { culturalPois } from '../data/culturalPois.js'

export const AUDIO_CACHE_NAME = 'trailexplorer-audio-v1'

export const AUDIO_FILES = culturalPois
  .filter(poi => poi.audioReady)
  .map(poi => poi.audioFile)

function requireStorage() {

  if (!globalThis.caches) {
    throw new Error(
      'Tarayıcı Cache API desteklemiyor.'
    )
  }

  return globalThis.caches

}

// ==========================================
// WAV VALIDATION
// ==========================================

export function validateWavBuffer(buffer) {

  if (!(buffer instanceof ArrayBuffer) ||
      buffer.byteLength <= 44) {
    throw new Error('Geçersiz WAV dosyası.')
  }

  const view = new DataView(buffer)

  function chunkName(offset) {
    return String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    )
  }

  if (
    chunkName(0) !== 'RIFF' ||
    chunkName(8) !== 'WAVE'
  ) {
    throw new Error('Geçersiz WAV başlığı.')
  }

  let offset = 12
  let format = null
  let dataBytes = 0

  while (offset + 8 <= buffer.byteLength) {

    const name = chunkName(offset)
    const size = view.getUint32(offset + 4, true)
    const start = offset + 8

    if (start + size > buffer.byteLength) {
      throw new Error('Eksik WAV verisi.')
    }

    if (name === 'fmt ') {

      if (size < 16) {
        throw new Error('Geçersiz ses formatı.')
      }

      format = {
        codec: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        sampleRate: view.getUint32(start + 4, true),
        byteRate: view.getUint32(start + 8, true),
        bits: view.getUint16(start + 14, true)
      }

    }

    if (name === 'data') {
      dataBytes = size
    }

    offset = start + size + size % 2

  }

  if (
    !format ||
    format.codec !== 1 ||
    format.channels !== 1 ||
    format.bits !== 16 ||
    format.sampleRate <= 0 ||
    format.byteRate !== format.sampleRate * 2 ||
    dataBytes <= 0 ||
    dataBytes % 2 !== 0
  ) {
    throw new Error('Mono PCM ses dosyası bekleniyor.')
  }

  return {
    ...format,
    bytes: buffer.byteLength,
    duration: dataBytes / format.byteRate
  }

}

// ==========================================
// NETWORK AUDIO LOADING
// ==========================================

async function fetchAudioFile(path, signal) {

  const response = await fetch(path, {
    signal,
    cache: 'no-store'
  })

  if (!response.ok) {
    throw new Error(
      `Ses dosyası yüklenemedi: ${response.status}`
    )
  }

  const bytes = await response.arrayBuffer()

  validateWavBuffer(bytes)

  return bytes

}

// ==========================================
// CACHE STATUS
// ==========================================

export async function getOfflineAudioStatus() {

  const storage = requireStorage()

  let count = 0
  let bytes = 0

  for (const path of AUDIO_FILES) {

    const response = await storage.match(path, {
      cacheName: AUDIO_CACHE_NAME
    })

    if (!response) continue

    try {

      const buffer = await response.arrayBuffer()

      const info = validateWavBuffer(buffer)

      count++
      bytes += info.bytes

    } catch {

      // Invalid files are not counted as available.

    }

  }

  return {
    count,
    total: AUDIO_FILES.length,
    bytes,
    ready: AUDIO_FILES.length > 0 &&
      count === AUDIO_FILES.length
  }

}

// ==========================================
// DOWNLOAD ALL AUDIO FILES
// ==========================================

export async function downloadOfflineAudio(
  onProgress = () => {}
) {

  const storage = requireStorage()

  const controller = new AbortController()

  const timer = setTimeout(
    () => controller.abort(),
    30000
  )

  try {

    const downloaded = []

    // Validate all files before writing to Cache Storage.

    for (const path of AUDIO_FILES) {

      const bytes = await fetchAudioFile(
        path,
        controller.signal
      )

      downloaded.push({ path, bytes })

      onProgress(
        downloaded.length,
        AUDIO_FILES.length
      )

    }

    const cache = await storage.open(AUDIO_CACHE_NAME)

    for (const file of downloaded) {

      await cache.put(
        file.path,
        new Response(file.bytes, {
          status: 200,
          headers: {
            'Content-Type': 'audio/wav'
          }
        })
      )

    }

    const status = await getOfflineAudioStatus()

    if (!status.ready) {
      throw new Error('Ses önbelleği doğrulanamadı.')
    }

    return status

  } finally {

    clearTimeout(timer)

  }

}

// ==========================================
// DELETE ONLY AUDIO CACHE
// ==========================================

export async function deleteOfflineAudio() {

  await requireStorage().delete(AUDIO_CACHE_NAME)

  return getOfflineAudioStatus()

}

// ==========================================
// CACHE-FIRST PLAYBACK
// ==========================================

export async function loadCulturalAudio(
  path,
  { signal } = {}
) {

  if (!AUDIO_FILES.includes(path)) {
    throw new Error('Bilinmeyen kültürel ses dosyası.')
  }

  signal?.throwIfAborted()

  if (globalThis.caches) {

    try {

      const response = await globalThis.caches.match(
        path,
        { cacheName: AUDIO_CACHE_NAME }
      )

      if (response) {

        const bytes = await response.arrayBuffer()

        signal?.throwIfAborted()

        validateWavBuffer(bytes)

        return { bytes, source: 'cache' }

      }

    } catch {

      signal?.throwIfAborted()

      // If cache access fails, try the network.

    }

  }

  signal?.throwIfAborted()

  try {

    const bytes = await fetchAudioFile(path, signal)

    return { bytes, source: 'network' }

  } catch {

    signal?.throwIfAborted()

    throw new Error(
      'Ses dosyasına erişilemiyor. Bağlantı varken çevrimdışı ses paketini indir.'
    )

  }

}

export function formatAudioSize(bytes) {

  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 KB'
  }

  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`
  }

  return `${(bytes / 1024).toFixed(2)} KiB`

}