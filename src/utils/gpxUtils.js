
import { calculateDistance } from './geoUtils.js'

// ==========================================
// TRAILEXPLORER - GPX UTILITIES
// ==========================================

export const MAX_GPX_FILE_SIZE = 10 * 1024 * 1024
export const MAX_GPX_POINTS = 50000

// ==========================================
// 1. XML YARDIMCI FONKSİYONLARI
// ==========================================

function getChildren(element, tagName) {
  if (!element) return []

  return Array.from(element.children).filter(
    child => child.localName === tagName
  )
}

function getChild(element, tagName) {
  return getChildren(element, tagName)[0] ?? null
}

function getText(element, tagName) {
  return getChild(element, tagName)
    ?.textContent?.trim() || ''
}

function parseNumber(value) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ''
  ) {
    return null
  }

  const number = Number(value)

  return Number.isFinite(number)
    ? number
    : null
}

function parseTimestamp(value) {
  if (!value) return null

  const timestamp = Date.parse(value)

  return Number.isFinite(timestamp)
    ? timestamp
    : null
}

// ==========================================
// 2. GPX NOKTASINI AYRIŞTIR
// ==========================================

function parseGPXPoint(element) {
  const latitude = parseNumber(
    element.getAttribute('lat')
  )

  const longitude = parseNumber(
    element.getAttribute('lon')
  )

  if (
    latitude === null ||
    longitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error(
      'GPX dosyasında geçersiz GPS koordinatı bulunuyor.'
    )
  }

  const altitude = parseNumber(
    getText(element, 'ele')
  )

  const timestamp = parseTimestamp(
    getText(element, 'time')
  )

  return {
    latitude,
    longitude,
    altitude,
    timestamp
  }
}

// ==========================================
// 3. GPX İSTATİSTİKLERİNİ HESAPLA
// ==========================================

export function calculateGPXStatistics(
  segments = []
) {
  let distance = 0
  let elevationGain = 0
  let elevationLoss = 0

  let maxElevation = null
  let minElevation = null

  let hasElevation = false
  let hasElevationPairs = false
  let hasCompleteTime = true

  let duration = 0
  let pointCount = 0

  const elevationProfile = []

  for (const segment of segments) {

    for (
      let index = 0;
      index < segment.length;
      index++
    ) {
      const point = segment[index]

      pointCount++

      // Zaman bilgisi kontrolü
      if (!Number.isFinite(point.timestamp)) {
        hasCompleteTime = false
      }

      // Minimum ve maksimum rakım
      if (Number.isFinite(point.altitude)) {
        hasElevation = true

        maxElevation =
          maxElevation === null
            ? point.altitude
            : Math.max(
                maxElevation,
                point.altitude
              )

        minElevation =
          minElevation === null
            ? point.altitude
            : Math.min(
                minElevation,
                point.altitude
              )
      }

      if (index > 0) {
        const previousPoint = segment[index - 1]

        // İki GPS noktası arasındaki mesafe
        distance += calculateDistance(
          previousPoint,
          point
        )

        // Yükseliş ve iniş hesabı
        if (
          Number.isFinite(previousPoint.altitude) &&
          Number.isFinite(point.altitude)
        ) {
          hasElevationPairs = true

          const difference =
            point.altitude -
            previousPoint.altitude

          if (difference > 0) {
            elevationGain += difference
          } else if (difference < 0) {
            elevationLoss += Math.abs(
              difference
            )
          }
        }

        // Zaman farkı
        if (
          Number.isFinite(previousPoint.timestamp) &&
          Number.isFinite(point.timestamp)
        ) {
          const timeDifference =
            point.timestamp -
            previousPoint.timestamp

          if (timeDifference >= 0) {
            duration += timeDifference / 1000
          } else {
            hasCompleteTime = false
          }
        } else {
          hasCompleteTime = false
        }
      }

      // Yükselti grafiği
      elevationProfile.push({
        index: pointCount - 1,
        distance: Number(
          (distance / 1000).toFixed(4)
        ),
        elevation: point.altitude
      })
    }
  }

  const validDuration =
    hasCompleteTime && pointCount >= 2
      ? Math.round(duration)
      : null

  return {
    distance,

    distanceKm: Number(
      (distance / 1000).toFixed(2)
    ),

    duration: validDuration,

    averageSpeed:
      validDuration > 0
        ? Number(
            (
              (distance / 1000) /
              (validDuration / 3600)
            ).toFixed(2)
          )
        : null,

    elevationGain: hasElevationPairs
      ? Math.round(elevationGain)
      : null,

    elevationLoss: hasElevationPairs
      ? Math.round(elevationLoss)
      : null,

    maxElevation,

    minElevation,

    pointCount,

    segmentCount: segments.length,

    hasElevation,

    hasCompleteTime,

    elevationProfile
  }
}

// ==========================================
// 4. GPX XML DOSYASINI AYRIŞTIR
// ==========================================

export function parseGPX(xmlText) {

  if (
    typeof xmlText !== 'string' ||
    !xmlText.trim()
  ) {
    throw new Error('GPX dosyası boş.')
  }

  if (
    new Blob([xmlText]).size >
    MAX_GPX_FILE_SIZE
  ) {
    throw new Error(
      'GPX dosyası en fazla 10 MB olabilir.'
    )
  }

  // Harici XML tanımlarını kabul etme
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlText)) {
    throw new Error(
      'Desteklenmeyen XML tanımı bulundu.'
    )
  }

  const parser = new DOMParser()

  const document = parser.parseFromString(
    xmlText,
    'application/xml'
  )

  const root = document.documentElement

  if (
    document.getElementsByTagNameNS(
      '*',
      'parsererror'
    ).length > 0 ||
    root?.localName !== 'gpx'
  ) {
    throw new Error(
      'Geçersiz GPX dosyası.'
    )
  }

  const metadata = getChild(root, 'metadata')

  const tracks = getChildren(root, 'trk')
  const routes = getChildren(root, 'rte')

    let name
    let description
    let segments
    let sourceType

  // ========================================
  // KAYDEDİLMİŞ GPS GÜZERGÂHI
  // ========================================

  if (tracks.length > 0) {

    if (tracks.length > 1) {
      throw new Error(
        'Şimdilik tek güzergâh içeren GPX dosyaları destekleniyor.'
      )
    }

    const track = tracks[0]

    name =
      getText(track, 'name') ||
      getText(metadata, 'name')

    description =
      getText(track, 'desc') ||
      getText(metadata, 'desc')

    segments = getChildren(
      track,
      'trkseg'
    ).map(segment => {

      return getChildren(
        segment,
        'trkpt'
      ).map(parseGPXPoint)

    }).filter(segment => segment.length > 0)

    sourceType = 'track'

  // ========================================
  // PLANLANMIŞ GPX ROTASI
  // ========================================

  } else if (routes.length > 0) {

    if (routes.length > 1) {
      throw new Error(
        'Şimdilik tek rota içeren GPX dosyaları destekleniyor.'
      )
    }

    const route = routes[0]

    name =
      getText(route, 'name') ||
      getText(metadata, 'name')

    description =
      getText(route, 'desc') ||
      getText(metadata, 'desc')

    const routePoints = getChildren(
      route,
      'rtept'
    ).map(parseGPXPoint)

    segments = routePoints.length > 0
      ? [routePoints]
      : []

    sourceType = 'route'

  } else {
    throw new Error(
      'GPX dosyasında yürüyüş veya rota bulunamadı.'
    )
  }

  // ========================================
  // GPS NOKTALARINI KONTROL ET
  // ========================================

  const points = segments.flat()

  if (
    points.length < 2 ||
    !segments.some(segment => segment.length >= 2)
  ) {
    throw new Error(
      'GPX dosyasında yeterli GPS noktası bulunmuyor.'
    )
  }

  if (points.length > MAX_GPX_POINTS) {
    throw new Error(
      'GPX dosyası en fazla 50.000 GPS noktası içerebilir.'
    )
  }

  // ========================================
  // İSTATİSTİKLERİ HESAPLA
  // ========================================

  const statistics =
    calculateGPXStatistics(segments)

  // ========================================
  // LEAFLET KOORDİNATLARI
  // ========================================

  const coordinates = points.map(point => [
    point.latitude,
    point.longitude
  ])

  // Ayrı GPS bölümlerini koru
  const mapSegments = segments.map(
    segment => segment.map(point => [
      point.latitude,
      point.longitude
    ])
  )

  // ========================================
  // GPX SONUÇLARI
  // ========================================

  return {
    name: name || 'İçe Aktarılan GPX Rotası',

    description,

    sourceType,

    points,

    segments,

    coordinates,

    mapSegments,

    statistics,

    startPoint: coordinates[0],

    endPoint:
      coordinates[coordinates.length - 1]
  }
}

// ==========================================
// 5. KULLANICININ YÜKLEDİĞİ DOSYAYI OKU
// ==========================================

export async function readGPXFile(file) {

  if (!file) {
    throw new Error(
      'Lütfen bir GPX dosyası seçin.'
    )
  }

  if (!file.name.toLowerCase().endsWith('.gpx')) {
    throw new Error(
      'Yalnızca .gpx uzantılı dosyalar destekleniyor.'
    )
  }

  if (file.size > MAX_GPX_FILE_SIZE) {
    throw new Error(
      'GPX dosyası en fazla 10 MB olabilir.'
    )
  }

  if (file.size === 0) {
    throw new Error(
      'Seçilen GPX dosyası boş.'
    )
  }

  const xmlText = await file.text()

  const result = parseGPX(xmlText)

  return {
    ...result,

    fileName: file.name,

    fileSize: file.size
  }
}
