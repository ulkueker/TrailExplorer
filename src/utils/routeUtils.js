
import { calculateDistance } from './geoUtils.js'

// ==========================================
// TRAILEXPLORER - ROUTE FOLLOWING UTILITIES
// ==========================================

const EARTH_RADIUS = 6371000

export const DEFAULT_OFF_ROUTE_THRESHOLD = 50

export const FINISH_THRESHOLD = 25

const toRadians = degrees => degrees * Math.PI / 180

// ==========================================
// 1. KOORDİNAT DOĞRULAMA
// ==========================================

export function normalizeCoordinate(point) {
  if (!point) return null

  const latitude = Array.isArray(point)
    ? point[0]
    : point.latitude ?? point.lat

  const longitude = Array.isArray(point)
    ? point[1]
    : point.longitude ?? point.lng ?? point.lon

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null
  }

  return {
    latitude,
    longitude
  }
}

// ==========================================
// 2. ROTA KOORDİNATLARINI HAZIRLAMA
// ==========================================

export function normalizeRoute(coordinates = []) {
  if (!Array.isArray(coordinates)) return []

  return coordinates
    .map(normalizeCoordinate)
    .filter(Boolean)
}

// ==========================================
// 3. TOPLAM ROTA MESAFESİ
// ==========================================

export function calculateRouteDistance(coordinates = []) {
  const points = normalizeRoute(coordinates)

  let totalDistance = 0

  for (let i = 1; i < points.length; i++) {
    totalDistance += calculateDistance(
      points[i - 1],
      points[i]
    )
  }

  return totalDistance
}

// ==========================================
// 4. BİRİKİMLİ ROTA MESAFELERİ
// ==========================================

export function calculateCumulativeDistances(
  coordinates = []
) {
  const points = normalizeRoute(coordinates)

  if (points.length === 0) return []

  const distances = [0]

  for (let i = 1; i < points.length; i++) {
    const segmentDistance = calculateDistance(
      points[i - 1],
      points[i]
    )

    distances.push(
      distances[i - 1] + segmentDistance
    )
  }

  return distances
}

// ==========================================
// 5. YEREL METRİK KOORDİNAT DÖNÜŞÜMÜ
// ==========================================

function toLocalXY(point, origin) {
  const latitudeDifference = toRadians(
    point.latitude - origin.latitude
  )

  const longitudeDifference = toRadians(
    point.longitude - origin.longitude
  )

  const referenceLatitude = toRadians(
    origin.latitude
  )

  return {
    x:
      EARTH_RADIUS *
      longitudeDifference *
      Math.cos(referenceLatitude),

    y:
      EARTH_RADIUS *
      latitudeDifference
  }
}

// ==========================================
// 6. BİR NOKTANIN ROTA SEGMENTİNE
//    EN YAKIN KONUMUNU BULMA
// ==========================================

export function findClosestPointOnSegment(
  position,
  segmentStart,
  segmentEnd
) {
  const current = normalizeCoordinate(position)
  const start = normalizeCoordinate(segmentStart)
  const end = normalizeCoordinate(segmentEnd)

  if (!current || !start || !end) {
    return null
  }

  const pointXY = toLocalXY(current, start)
  const endXY = toLocalXY(end, start)

  const segmentLengthSquared =
    endXY.x ** 2 + endXY.y ** 2

  let fraction = 0

  if (segmentLengthSquared > 0) {
    fraction =
      (
        pointXY.x * endXY.x +
        pointXY.y * endXY.y
      ) / segmentLengthSquared

    fraction = Math.max(
      0,
      Math.min(1, fraction)
    )
  }

  const closestPoint = {
    latitude:
      start.latitude +
      fraction *
      (end.latitude - start.latitude),

    longitude:
      start.longitude +
      fraction *
      (end.longitude - start.longitude)
  }

  return {
    closestPoint,

    distance: calculateDistance(
      current,
      closestPoint
    ),

    fraction
  }
}

// ==========================================
// 7. ROTA ÜZERİNDEKİ EN YAKIN NOKTA
// ==========================================

export function findClosestPointOnRoute(
  position,
  coordinates = []
) {
  const current = normalizeCoordinate(position)
  const points = normalizeRoute(coordinates)

  if (!current || points.length < 2) {
    return null
  }

  const cumulativeDistances =
    calculateCumulativeDistances(points)

  let bestMatch = null

  for (let i = 0; i < points.length - 1; i++) {
    const result = findClosestPointOnSegment(
      current,
      points[i],
      points[i + 1]
    )

    if (!result) continue

    if (
      !bestMatch ||
      result.distance < bestMatch.distance
    ) {
      const segmentLength =
        cumulativeDistances[i + 1] -
        cumulativeDistances[i]

      bestMatch = {
        closestPoint: result.closestPoint,

        distance: result.distance,

        segmentIndex: i,

        segmentFraction: result.fraction,

        distanceAlongRoute:
          cumulativeDistances[i] +
          segmentLength * result.fraction
      }
    }
  }

  return bestMatch
}

// ==========================================
// 8. ROTA TAKİP İSTATİSTİKLERİ
// ==========================================

export function calculateRouteProgress(
  position,
  coordinates = [],
  offRouteThreshold = DEFAULT_OFF_ROUTE_THRESHOLD
) {
  const current = normalizeCoordinate(position)
  const points = normalizeRoute(coordinates)

  if (!current || points.length < 2) {
    return null
  }

  const totalDistance =
    calculateRouteDistance(points)

  if (totalDistance <= 0) return null

  const closest = findClosestPointOnRoute(
    current,
    points
  )

  if (!closest) return null

  const completedDistance = Math.max(
    0,
    Math.min(
      totalDistance,
      closest.distanceAlongRoute
    )
  )

  const remainingDistance = Math.max(
    0,
    totalDistance - completedDistance
  )

  const progressPercentage = Math.max(
    0,
    Math.min(
      100,
      completedDistance / totalDistance * 100
    )
  )

  const distanceToStart = calculateDistance(
    current,
    points[0]
  )

  const distanceToFinish = calculateDistance(
    current,
    points[points.length - 1]
  )

  const isOffRoute =
    closest.distance > offRouteThreshold

  const isNearFinish =
    distanceToFinish <= FINISH_THRESHOLD &&
    remainingDistance <= FINISH_THRESHOLD &&
    !isOffRoute

  return {
    totalDistance,

    completedDistance,

    remainingDistance,

    progressPercentage,

    deviationDistance: closest.distance,

    distanceToStart,

    distanceToFinish,

    closestPoint: closest.closestPoint,

    segmentIndex: closest.segmentIndex,

    isOffRoute,

    isNearFinish,

    offRouteThreshold
  }
}

// ==========================================
// 9. MESAFE BİÇİMLENDİRME
// ==========================================

export function formatRouteDistance(meters) {
  if (
    !Number.isFinite(meters) ||
    meters < 0
  ) {
    return '—'
  }

  if (meters < 1000) {
    return `${Math.round(meters)} m`
  }

  return `${(meters / 1000).toFixed(2)} km`
}

// ==========================================
// 10. ROTA DURUMU
// ==========================================

export function getRouteStatus(progress) {
  if (!progress) {
    return {
      type: 'waiting',
      message: 'GPS konumu bekleniyor...'
    }
  }

  if (progress.isOffRoute) {
    return {
      type: 'warning',
      message: 'Rotadan uzaklaştın!'
    }
  }

  if (progress.isNearFinish) {
    return {
      type: 'finish',
      message: 'Bitiş noktasına ulaştın!'
    }
  }

  return {
    type: 'success',
    message: 'Doğru güzergâhta ilerliyorsun.'
  }
}
