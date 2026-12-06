
// Dünya'nın ortalama yarıçapı (metre)
const EARTH_RADIUS = 6371000

// Dereceyi radyana dönüştür
export function toRadians(degrees) {
  return degrees * Math.PI / 180
}

// İki GPS noktası arasındaki mesafeyi hesapla
// Haversine algoritması
export function calculateDistance(point1, point2) {
  const lat1 = toRadians(point1.latitude)
  const lat2 = toRadians(point2.latitude)

  const deltaLat = toRadians(
    point2.latitude - point1.latitude
  )

  const deltaLon = toRadians(
    point2.longitude - point1.longitude
  )

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
    Math.cos(lat2) *
    Math.sin(deltaLon / 2) ** 2

  const safeA = Math.min(1, Math.max(0, a))

  const c = 2 * Math.atan2(
    Math.sqrt(safeA),
    Math.sqrt(1 - safeA)
  )

  return EARTH_RADIUS * c
}

// Yürüyüşün toplam mesafesi (metre)
export function calculateTotalDistance(points) {
  if (!points || points.length < 2) {
    return 0
  }

  let totalDistance = 0

  for (let i = 1; i < points.length; i++) {
    if (points[i].segmentStart) continue

    totalDistance += calculateDistance(
      points[i - 1],
      points[i]
    )
  }

  return totalDistance
}

// Toplam yükseliş ve iniş
export function calculateElevation(points) {
  let gain = 0
  let loss = 0

  const elevations = points
    .map(point => point.altitude)
    .filter(Number.isFinite)

  for (let i = 1; i < points.length; i++) {
    if (points[i].segmentStart) continue

    const previous = points[i - 1].altitude
    const current = points[i].altitude

    if (
      !Number.isFinite(previous) ||
      !Number.isFinite(current)
    ) {
      continue
    }

    const difference = current - previous

    if (difference > 0) {
      gain += difference
    } else {
      loss += Math.abs(difference)
    }
  }

  return {
    gain: elevations.length > 1 ? Math.round(gain) : null,
    loss: elevations.length > 1 ? Math.round(loss) : null,

    maxElevation: elevations.length
      ? Math.max(...elevations)
      : null,

    minElevation: elevations.length
      ? Math.min(...elevations)
      : null
  }
}

// Ortalama hız (km/saat)
export function calculateAverageSpeed(
  distanceMeters,
  durationSeconds
) {
  if (durationSeconds <= 0) return 0

  const distanceKm = distanceMeters / 1000
  const durationHours = durationSeconds / 3600

  return distanceKm / durationHours
}

// Ortalama tempo (dakika/km)
export function calculatePace(
  distanceMeters,
  durationSeconds
) {
  if (distanceMeters <= 0) return 0

  return (
    durationSeconds / 60
  ) / (
    distanceMeters / 1000
  )
}

// Mesafeyi kilometre olarak biçimlendir
export function formatDistance(distanceMeters) {
  return (distanceMeters / 1000).toFixed(2)
}

// Süreyi saat:dakika:saniye olarak biçimlendir
export function formatDuration(totalSeconds) {
  const seconds = Math.max(
    0,
    Math.floor(totalSeconds)
  )

  const hours = Math.floor(seconds / 3600)

  const minutes = Math.floor(
    (seconds % 3600) / 60
  )

  const remainingSeconds = seconds % 60

  return [
    hours,
    minutes,
    remainingSeconds
  ]
    .map(value => String(value).padStart(2, '0'))
    .join(':')
}

// Tempoyu dakika:saniye olarak biçimlendir
export function formatPace(pace) {
  if (!Number.isFinite(pace) || pace <= 0) {
    return '--:--'
  }

  const totalSeconds = Math.round(pace * 60)

  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

// GPS noktalarını Leaflet formatına dönüştür
export function toLeafletCoordinates(points) {
  return points.map(point => [
    point.latitude,
    point.longitude
  ])
}

// GPS noktalarını backend formatına dönüştür
export function toDatabaseCoordinates(points) {
  return points.map(point => [
    point.latitude,
    point.longitude,
    point.altitude ?? null,
    new Date(point.timestamp).toISOString()
  ])
}
