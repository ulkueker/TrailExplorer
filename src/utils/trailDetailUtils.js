
import { calculateGPXStatistics } from './gpxUtils.js'
import { formatDuration } from './geoUtils.js'

// ==========================================
// TRAILEXPLORER - TRAIL DETAIL UTILITIES
// ==========================================

// ==========================================
// 1. SAYISAL VERİLERİ NORMALİZE ET
// ==========================================

function normalizeNumber(value) {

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

// ==========================================
// 2. ZAMAN BİLGİSİNİ NORMALİZE ET
// ==========================================

function normalizeTimestamp(value) {

  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null
  }

  const timestamp =
    typeof value === 'number'
      ? value
      : Date.parse(value)

  return Number.isFinite(timestamp)
    ? timestamp
    : null
}

// ==========================================
// 3. GPS NOKTASINI NORMALİZE ET
// ==========================================

function normalizePoint(point) {

  const isArray = Array.isArray(point)

  const latitude = normalizeNumber(
    isArray
      ? point[0]
      : point?.latitude ?? point?.lat
  )

  const longitude = normalizeNumber(
    isArray
      ? point[1]
      : point?.longitude ??
        point?.lng ??
        point?.lon
  )

  if (
    latitude === null ||
    longitude === null ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null
  }

  return {
    latitude,

    longitude,

    altitude: normalizeNumber(
      isArray
        ? point[2]
        : point?.altitude ??
          point?.elevation ??
          point?.ele
    ),

    timestamp: normalizeTimestamp(
      isArray
        ? point[3]
        : point?.timestamp ??
          point?.time
    ),

    segmentStart:
      isArray
        ? point[4] === true ||
          point[4] === 1
        : point?.segment_start === 1 ||
          point?.segment_start === true ||
          point?.segmentStart === true ||
          point?.segmentStart === 1
  }
}

// ==========================================
// 4. GPS SEGMENTLERİNİ OLUŞTUR
// ==========================================

export function getTrailSegments(trail) {

  if (!trail) return []

  // Veritabanından gelen segmentleri koru

  if (
    Array.isArray(trail.segments) &&
    trail.segments.length > 0
  ) {

    return trail.segments
      .filter(Array.isArray)
      .map(segment =>
        segment
          .map(normalizePoint)
          .filter(Boolean)
      )
      .filter(segment => segment.length > 0)
  }

  // Alternatif koordinat kaynakları

  const sourcePoints =
    Array.isArray(trail.track_points) &&
    trail.track_points.length > 0

      ? trail.track_points

      : Array.isArray(trail.points) &&
        trail.points.length > 0

        ? trail.points

        : trail.coordinates ?? []

  if (!Array.isArray(sourcePoints)) {
    return []
  }

  const segments = []

  for (const rawPoint of sourcePoints) {

    const point = normalizePoint(rawPoint)

    if (!point) continue

    if (
      segments.length === 0 ||
      point.segmentStart
    ) {
      segments.push([])
    }

    segments[segments.length - 1].push(
      point
    )
  }

  return segments
}

// ==========================================
// 5. ROTA KAYNAK TÜRÜ
// ==========================================

export function getTrailSourceLabel(trail) {

  if (!trail?.isCommunityTrail) {
    return 'Örnek Rota'
  }

  switch (trail.source_type) {

    case 'gps':
      return 'GPS Yürüyüş Kaydı'

    case 'gpx-track':
      return 'GPX Güzergâhı'

    case 'gpx-route':
      return 'GPX Planlanmış Rota'

    case 'planned':
      return 'Planlanmış Rota'

    default:
      return 'Topluluk Rotası'
  }
}

// ==========================================
// 6. TARİH BİLGİSİNİ BİÇİMLENDİR
// ==========================================

export function formatTrailDate(value) {

  if (!value) return '—'

  let dateValue = String(value)

  // SQLite UTC tarih formatı

  if (
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
      .test(dateValue)
  ) {

    dateValue =
      dateValue.replace(' ', 'T') + 'Z'
  }

  const date = new Date(dateValue)

  if (!Number.isFinite(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat(
    'tr-TR',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }
  ).format(date)
}

// ==========================================
// 7. MESAFE BİÇİMLENDİRME
// ==========================================

export function formatTrailDistance(value) {

  if (!Number.isFinite(value)) {
    return '—'
  }

  return `${value.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} km`
}

// ==========================================
// 8. RAKIM BİÇİMLENDİRME
// ==========================================

export function formatTrailElevation(value) {

  if (!Number.isFinite(value)) {
    return '—'
  }

  return `${Math.round(value).toLocaleString(
    'tr-TR'
  )} m`
}

// ==========================================
// 9. ORTALAMA HIZ BİÇİMLENDİRME
// ==========================================

export function formatTrailSpeed(value) {

  if (!Number.isFinite(value)) {
    return '—'
  }

  return `${value.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} km/sa`
}

// ==========================================
// 10. ORTALAMA TEMPO HESAPLAMA
// ==========================================

export function calculateTrailPace(
  distanceKm,
  durationSeconds
) {

  if (
    !Number.isFinite(distanceKm) ||
    !Number.isFinite(durationSeconds) ||
    distanceKm <= 0 ||
    durationSeconds <= 0
  ) {
    return null
  }

  return durationSeconds / distanceKm
}

// ==========================================
// 11. TEMPO BİÇİMLENDİRME
// ==========================================

export function formatTrailPace(value) {

  if (
    !Number.isFinite(value) ||
    value <= 0
  ) {
    return '—'
  }

  const totalSeconds = Math.round(value)

  const minutes = Math.floor(
    totalSeconds / 60
  )

  const seconds = totalSeconds % 60

  return `${minutes}:${String(seconds).padStart(
    2,
    '0'
  )} dk/km`
}

// ==========================================
// 12. GPS KOORDİNATLARINI BİÇİMLENDİR
// ==========================================

export function formatTrailCoordinates(point) {

  if (!point) return '—'

  return `${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`
}

// ==========================================
// 13. SEGMENT DESTEKLİ YÜKSELTİ PROFİLİ
// ==========================================

export function buildTrailElevationProfile(
  segments,
  statistics
) {

  const profile =
    statistics?.elevationProfile ?? []

  const result = []

  let profileIndex = 0

  for (
    let segmentIndex = 0;
    segmentIndex < segments.length;
    segmentIndex++
  ) {

    const segment = segments[segmentIndex]

    // Segmentler arasındaki yapay çizgiyi engelle

    if (
      segmentIndex > 0 &&
      profile[profileIndex]
    ) {

      result.push({
        distance:
          profile[profileIndex].distance,

        elevation: null,

        isGap: true
      })
    }

    for (
      let pointIndex = 0;
      pointIndex < segment.length;
      pointIndex++
    ) {

      const point = profile[profileIndex]

      profileIndex++

      if (!point) continue

      result.push({
        distance: point.distance,

        elevation: point.elevation,

        segment: segmentIndex + 1,

        isGap: false
      })
    }
  }

  return result
}

// ==========================================
// 14. TÜM ROTA İSTATİSTİKLERİNİ OLUŞTUR
// ==========================================

export function getTrailDetails(trail) {

  if (!trail) return null

  const segments = getTrailSegments(trail)

  // Eski veya planlanmış rotaların doğrulanmamış
  // zaman damgalarından istatistik üretme

  const hasTrustedTimestamps = [
    'gps',
    'gpx-track',
    'gpx-route'
  ].includes(trail.source_type)

  const calculationSegments = segments.map(
    segment => segment.map(point => ({
      ...point,

      timestamp: hasTrustedTimestamps
        ? point.timestamp
        : null
    }))
  )

  const calculated = calculateGPXStatistics(
    calculationSegments
  )

  const storedDistance =
    normalizeNumber(trail.distance)

  const distanceKm =
    storedDistance ??
    (
      calculated.pointCount >= 2
        ? calculated.distanceKm
        : null
    )

  const durationSeconds =
    normalizeNumber(
      trail.durationSeconds ??
      trail.duration
    ) ??
    calculated.duration

  const elevationGain =
    normalizeNumber(
      trail.elevation_gain ??
      trail.elevationGain
    ) ??
    calculated.elevationGain

  const maxElevation =
    normalizeNumber(
      trail.max_elevation ??
      trail.maxElevation
    ) ??
    calculated.maxElevation

  // Yalnızca kayıt türü bilinen aktivitelerde
  // ortalama hız ve tempo hesapla

  const isRecordedActivity =
    trail.source_type === 'gps' ||
    trail.source_type === 'gpx-track'

  const averageSpeed =
    isRecordedActivity &&
    Number.isFinite(distanceKm) &&
    durationSeconds > 0

      ? (distanceKm / durationSeconds) * 3600

      : null

  const pace = isRecordedActivity
    ? calculateTrailPace(
        distanceKm,
        durationSeconds
      )
    : null

  const points = segments.flat()

  const startPoint = points[0] ?? null

  const endPoint = points.at(-1) ?? null

  const elevationProfile =
    buildTrailElevationProfile(
      segments,
      calculated
    )

  return {

    distanceKm,

    durationSeconds,

    durationLabel:
      Number.isFinite(durationSeconds)
        ? formatDuration(durationSeconds)
        : typeof trail.duration === 'string'
          ? trail.duration
          : '—',

    durationType:
      isRecordedActivity
        ? 'Kayıt süresi'
        : trail.source_type === 'planned' ||
          trail.source_type === 'gpx-route'
          ? 'Tahmini süre'
          : 'Süre',

    elevationGain,

    elevationLoss:
      calculated.elevationLoss,

    maxElevation,

    minElevation:
      calculated.minElevation,

    averageSpeed,

    pace,

    pointCount: points.length,

    segmentCount: segments.length,

    startPoint,

    endPoint,

    elevationProfile,

    hasElevation:
      calculated.hasElevation,

    sourceLabel:
      getTrailSourceLabel(trail),

    publishedDate:
      formatTrailDate(
        trail.created_at
      ),

    author:
      trail.display_name ||
      (
        trail.isCommunityTrail
          ? 'Misafir Kullanıcı'
          : 'TrailExplorer'
      ),

    category:
      trail.category ||
      'Doğa Yürüyüşü',

    difficulty:
      trail.difficulty || '—',

    description:
      trail.description ||
      'Bu rota için açıklama bulunmuyor.',

    location:
      trail.location ||
      'Konum belirtilmemiş'
  }
}

// ==========================================
// 15. ROTA PAYLAŞIM BAĞLANTISI
// ==========================================

export function createTrailShareURL(
  trail,
  baseURL = window.location.href
) {

  if (!trail) {
    throw new Error(
      'Paylaşılacak rota bulunamadı.'
    )
  }

  const url = new URL(baseURL)

  url.search = ''
  url.hash = ''

  if (trail.isCommunityTrail) {

    const id = Number(
      trail.databaseId ?? trail.id
    )

    if (
      !Number.isSafeInteger(id) ||
      id <= 0
    ) {
      throw new Error(
        'Geçersiz rota kimliği.'
      )
    }

    url.searchParams.set(
      'trail',
      String(id)
    )

  } else {

    if (
      trail.id === null ||
      trail.id === undefined
    ) {
      throw new Error(
        'Geçersiz örnek rota kimliği.'
      )
    }

    url.searchParams.set(
      'sample',
      String(trail.id)
    )
  }

  return url.toString()
}
