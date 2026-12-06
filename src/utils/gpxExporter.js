
import {
  MAX_GPX_POINTS
} from './gpxUtils.js'

// ==========================================
// TRAILEXPLORER - GPX EXPORTER
// ==========================================

// ==========================================
// 1. XML KARAKTERLERİNİ GÜVENLİ HALE GETİR
// ==========================================

function escapeXML(value) {

  const validText = Array.from(
    String(value ?? '')
  ).filter(character => {

    const code = character.codePointAt(0)

    return (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 32 && code <= 55295) ||
      (code >= 57344 && code <= 65533) ||
      (code >= 65536 && code <= 1114111)
    )

  }).join('')

  return validText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// ==========================================
// 2. SAYISAL VERİLERİ DOĞRULA
// ==========================================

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

// ==========================================
// 3. ZAMAN BİLGİSİNİ ISO FORMATINA DÖNÜŞTÜR
// ==========================================

function formatTimestamp(value) {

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

  if (!Number.isFinite(timestamp)) {
    return null
  }

  const date = new Date(timestamp)

  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : null
}

// ==========================================
// 4. GPS NOKTASINI NORMALİZE ET
// ==========================================

function normalizePoint(point) {

  const isArray = Array.isArray(point)

  const latitude = parseNumber(
    isArray
      ? point[0]
      : point?.latitude ?? point?.lat
  )

  const longitude = parseNumber(
    isArray
      ? point[1]
      : point?.longitude ??
        point?.lng ??
        point?.lon
  )

  const altitude = parseNumber(
    isArray
      ? point[2]
      : point?.altitude ??
        point?.elevation ??
        point?.ele
  )

  const timestamp = formatTimestamp(
    isArray
      ? point[3]
      : point?.timestamp ?? point?.time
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
      'Rota geçersiz GPS koordinatı içeriyor.'
    )
  }

  return {
    latitude,
    longitude,
    altitude,
    timestamp
  }
}

// ==========================================
// 5. GPS SEGMENTLERİNİ HAZIRLA
// ==========================================

function getSegments(trail) {

  // Orijinal segmentler mevcutsa koru

  if (
    Array.isArray(trail.segments) &&
    trail.segments.length > 0
  ) {
    return trail.segments
      .filter(segment =>
        Array.isArray(segment) &&
        segment.length > 0
      )
      .map(segment =>
        segment.map(normalizePoint)
      )
  }

  // Veri tabanındaki ayrıntılı GPS noktaları

  const sourcePoints =
    Array.isArray(trail.track_points) &&
    trail.track_points.length > 0

      ? trail.track_points

      : Array.isArray(trail.points) &&
        trail.points.length > 0

        ? trail.points

        : trail.coordinates ?? []

  if (!Array.isArray(sourcePoints)) {
    throw new Error(
      'Geçerli rota koordinatları bulunamadı.'
    )
  }

  const segments = []

  for (const point of sourcePoints) {

    const segmentStart =
      point?.segmentStart === true ||
      point?.segmentStart === 1 ||
      point?.segment_start === true ||
      point?.segment_start === 1

    if (
      segments.length === 0 ||
      segmentStart
    ) {
      segments.push([])
    }

    segments[segments.length - 1].push(
      normalizePoint(point)
    )
  }

  return segments
}

// ==========================================
// 6. DOSYA ADINI OLUŞTUR
// ==========================================

export function getGPXFileName(name) {

  const safeName = String(
    name || 'trailexplorer-rota'
  )
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/g, '')

  return `${safeName || 'trailexplorer-rota'}.gpx`
}

// ==========================================
// 7. GPX XML İÇERİĞİNİ OLUŞTUR
// ==========================================

export function buildGPX(
  trail,
  { includeTimestamps = false } = {}
) {

  if (!trail) {
    throw new Error('Rota bulunamadı.')
  }

  const segments = getSegments(trail)

  const pointCount = segments.reduce(
    (total, segment) =>
      total + segment.length,
    0
  )

  if (
    pointCount < 2 ||
    !segments.some(
      segment => segment.length >= 2
    )
  ) {
    throw new Error(
      'GPX oluşturmak için en az iki bağlantılı GPS noktası gerekiyor.'
    )
  }

  if (pointCount > MAX_GPX_POINTS) {
    throw new Error(
      'Rota 50.000 GPS noktası sınırını aşıyor.'
    )
  }

  const name = escapeXML(
    trail.name || 'TrailExplorer Rotası'
  )

  const description = escapeXML(
    trail.description || ''
  )

  // GPX 1.1 XML başlığı

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',

    '<gpx version="1.1" creator="TrailExplorer" xmlns="http://www.topografix.com/GPX/1/1">',

    '  <metadata>',

    `    <name>${name}</name>`
  ]

  if (description) {
    lines.push(
      `    <desc>${description}</desc>`
    )
  }

  lines.push(
    '  </metadata>',
    '  <trk>',
    `    <name>${name}</name>`
  )

  if (description) {
    lines.push(
      `    <desc>${description}</desc>`
    )
  }

  // GPS segmentlerini XML formatına dönüştür

  for (const segment of segments) {

    lines.push('    <trkseg>')

    for (const point of segment) {

      lines.push(
        `      <trkpt lat="${point.latitude.toFixed(8)}" lon="${point.longitude.toFixed(8)}">`
      )

      // Rakım bilgisi mevcutsa ekle

      if (Number.isFinite(point.altitude)) {

        lines.push(
          `        <ele>${point.altitude}</ele>`
        )
      }

      // Gerçek zaman bilgisi doğrulandıysa ekle

      if (
        includeTimestamps &&
        point.timestamp
      ) {

        lines.push(
          `        <time>${point.timestamp}</time>`
        )
      }

      lines.push('      </trkpt>')
    }

    lines.push('    </trkseg>')
  }

  lines.push(
    '  </trk>',
    '</gpx>'
  )

  return lines.join('\n')
}

// ==========================================
// 8. GPX DOSYASINI BİLGİSAYARA İNDİR
// ==========================================

export function downloadGPX(
  trail,
  options = {}
) {

  const xmlContent = buildGPX(
    trail,
    options
  )

  const fileName = getGPXFileName(
    trail.name
  )

  const blob = new Blob(
    [xmlContent],
    {
      type: 'application/gpx+xml;charset=utf-8'
    }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = fileName

  document.body.appendChild(link)

  try {

    link.click()

  } finally {

    link.remove()

    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  return {
    fileName,
    fileSize: blob.size
  }
}
