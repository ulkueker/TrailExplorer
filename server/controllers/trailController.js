
import db from '../database/db.js'

// ==========================================
// TRAILEXPLORER - TRAIL CONTROLLER
// ==========================================

const MAX_TRACK_POINTS = 50000

const SOURCE_TYPES = [
  'gps',
  'gpx-track',
  'gpx-route',
  'planned'
]

// ==========================================
// 1. GPS ZAMAN BİLGİSİNİ DOĞRULA
// ==========================================

function normalizeTimestamp(value) {

  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return ''
  }

  if (
    typeof value !== 'string' &&
    typeof value !== 'number'
  ) {
    throw new Error(
      'Geçersiz GPS zaman bilgisi.'
    )
  }

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    throw new Error(
      'Geçersiz GPS zaman bilgisi.'
    )
  }

  return date.toISOString()
}

// ==========================================
// 2. GPS NOKTALARINI DOĞRULA
// ==========================================

function normalizePoints(coordinates) {

  if (
    !Array.isArray(coordinates) ||
    coordinates.length < 2
  ) {
    throw new Error(
      'En az iki GPS noktası gereklidir.'
    )
  }

  if (coordinates.length > MAX_TRACK_POINTS) {
    throw new Error(
      'Bir rota en fazla 50.000 GPS noktası içerebilir.'
    )
  }

  const points = coordinates.map(
    (point, index) => {

      if (
        !Array.isArray(point) ||
        !Number.isFinite(point[0]) ||
        !Number.isFinite(point[1]) ||
        Math.abs(point[0]) > 90 ||
        Math.abs(point[1]) > 180
      ) {
        throw new Error(
          'Geçersiz GPS koordinatı bulundu.'
        )
      }

      const altitude = point[2] ?? null

      if (
        altitude !== null &&
        !Number.isFinite(altitude)
      ) {
        throw new Error(
          'Geçersiz rakım bilgisi bulundu.'
        )
      }

      const segmentStart =
        index === 0 ||
        point[4] === true ||
        point[4] === 1

      return {
        latitude: point[0],

        longitude: point[1],

        altitude,

        timestamp: normalizeTimestamp(
          point[3]
        ),

        segment_start: segmentStart ? 1 : 0
      }
    }
  )

  if (
    !points.some(
      point => point.segment_start === 0
    )
  ) {
    throw new Error(
      'En az iki bağlantılı GPS noktası gereklidir.'
    )
  }

  return points
}

// ==========================================
// 3. GPS NOKTALARINI VERİ TABANINDAN GETİR
// ==========================================

function getTrackPoints(trailId) {

  return db.prepare(`
    SELECT
      latitude,
      longitude,
      altitude,
      NULLIF(timestamp, '') AS timestamp,
      segment_start
    FROM track_points
    WHERE trail_id = ?
    ORDER BY id
  `).all(trailId)
}

// ==========================================
// 4. GPS SEGMENTLERİNİ OLUŞTUR
// ==========================================

function buildSegments(points) {

  const segments = []

  for (const point of points) {

    if (
      segments.length === 0 ||
      point.segment_start === 1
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
// 5. ROTA VERİLERİNİ BİÇİMLENDİR
// ==========================================

function formatTrail(trail) {

  const points = getTrackPoints(
    trail.id
  )

  const segments = buildSegments(
    points
  )

  const coordinates = points.map(
    point => [
      point.latitude,
      point.longitude
    ]
  )

  const mapSegments = segments.map(
    segment => segment.map(point => [
      point.latitude,
      point.longitude
    ])
  )

  return {
    ...trail,

    coordinates,

    track_points: points,

    segments,

    mapSegments,

    segment_count: segments.length,

    point_count: points.length
  }
}

// ==========================================
// 6. YAYINLANAN ROTALARI LİSTELE
// ==========================================

export function getTrails(req, res) {

  try {

    const trails = db.prepare(`
      SELECT trails.*, users.display_name
      FROM trails
      JOIN users
        ON trails.user_id = users.id
      WHERE trails.is_public = 1
      ORDER BY trails.created_at DESC
    `).all()

    res.json({
      success: true,

      trails: trails.map(formatTrail)
    })

  } catch (error) {

    console.error(error)

    res.status(500).json({
      success: false,
      message: 'Rotalar listelenemedi.'
    })
  }
}

// ==========================================
// 7. YENİ ROTA KAYDET
// ==========================================

export function createTrail(req, res) {

  const {
    user_id,
    name,
    description = '',
    location = '',
    category = 'Doğa Yürüyüşü',
    distance = 0,
    duration = 0,
    difficulty = 'Orta',
    elevation_gain = 0,
    max_elevation = null,
    image = null,
    source_trail_id = null,
    source_type = null,
    coordinates = []
  } = req.body ?? {}

  // ========================================
  // ROTA BİLGİLERİNİ DOĞRULA
  // ========================================

  if (
    typeof user_id !== 'string' ||
    !user_id ||
    typeof name !== 'string' ||
    !name.trim()
  ) {
    return res.status(400).json({
      success: false,

      message:
        'Geçerli kullanıcı ve rota adı gereklidir.'
    })
  }

  if (
    source_type !== null &&
    !SOURCE_TYPES.includes(source_type)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Geçersiz rota kaynak türü.'
    })
  }

  if (
    !Number.isFinite(distance) ||
    distance < 0 ||
    (
      duration !== null &&
      (!Number.isInteger(duration) || duration < 0)
    ) ||
    (
      elevation_gain !== null &&
      (
        !Number.isFinite(elevation_gain) ||
        elevation_gain < 0
      )
    ) ||
    (
      max_elevation !== null &&
      !Number.isFinite(max_elevation)
    )
  ) {
    return res.status(400).json({
      success: false,
      message: 'Geçersiz rota istatistikleri.'
    })
  }

  if (
    source_trail_id !== null &&
    (
      !Number.isInteger(source_trail_id) ||
      source_trail_id <= 0
    )
  ) {
    return res.status(400).json({
      success: false,
      message: 'Geçersiz referans rota kimliği.'
    })
  }

  // ========================================
  // GPS NOKTALARINI DOĞRULA
  // ========================================

  let points

  try {

    points = normalizePoints(coordinates)

  } catch (error) {

    return res.status(400).json({
      success: false,
      message: error.message
    })
  }

  // ========================================
  // VERİ TABANI İŞLEMLERİ
  // ========================================

  let transactionStarted = false

  try {

    const user = db.prepare(`
      SELECT id
      FROM users
      WHERE id = ?
    `).get(user_id)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      })
    }

    // Referans rotanın varlığını kontrol et

    if (source_trail_id !== null) {

      const sourceTrail = db.prepare(`
        SELECT id
        FROM trails
        WHERE id = ?
        AND is_public = 1
      `).get(source_trail_id)

      if (!sourceTrail) {
        return res.status(404).json({
          success: false,
          message: 'Referans rota bulunamadı.'
        })
      }
    }

    // Transaction başlat

    db.exec('BEGIN')

    transactionStarted = true

    // Rota bilgilerini kaydet

    const result = db.prepare(`
      INSERT INTO trails (
        user_id,
        name,
        description,
        location,
        category,
        distance,
        duration,
        difficulty,
        elevation_gain,
        max_elevation,
        image,
        source_trail_id,
        source_type,
        is_public
      )
      VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, 1
      )
    `).run(
      user_id,
      name.trim(),
      description,
      location,
      category,
      distance,
      duration,
      difficulty,
      elevation_gain,
      max_elevation,
      image,
      source_trail_id,
      source_type
    )

    const trailId = Number(
      result.lastInsertRowid
    )

    // GPS noktalarını kaydet

    const insertPoint = db.prepare(`
      INSERT INTO track_points (
        trail_id,
        latitude,
        longitude,
        altitude,
        timestamp,
        segment_start
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `)

    for (const point of points) {

      insertPoint.run(
        trailId,
        point.latitude,
        point.longitude,
        point.altitude,
        point.timestamp,
        point.segment_start
      )
    }

    // Transaction tamamla

    db.exec('COMMIT')

    transactionStarted = false

    return res.status(201).json({
      success: true,

      message:
        'Rota başarıyla kaydedildi ve yayınlandı.',

      trail_id: trailId,

      point_count: points.length,

      segment_count: points.filter(
        point => point.segment_start === 1
      ).length
    })

  } catch (error) {

    if (transactionStarted) {
      db.exec('ROLLBACK')
    }

    console.error(error)

    return res.status(500).json({
      success: false,
      message: 'Rota kaydedilemedi.'
    })
  }
}

// ==========================================
// 8. ROTA DETAYLARINI GETİR
// ==========================================

export function getTrailById(req, res) {

  try {

    const trail = db.prepare(`
      SELECT trails.*, users.display_name
      FROM trails
      JOIN users
        ON trails.user_id = users.id
      WHERE trails.id = ?
      AND trails.is_public = 1
    `).get(req.params.id)

    if (!trail) {

      return res.status(404).json({
        success: false,
        message: 'Rota bulunamadı.'
      })
    }

    return res.json({
      success: true,

      trail: formatTrail(trail)
    })

  } catch (error) {

    console.error(error)

    return res.status(500).json({
      success: false,
      message: 'Rota detayları alınamadı.'
    })
  }
}
