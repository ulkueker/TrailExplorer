export function normalizeAngle(angle) {

  if (!Number.isFinite(angle)) {
    throw new Error('Invalid spatial audio angle.')
  }

  return ((angle % 360) + 360) % 360

}

export function angleToAudioPosition(angle) {

  const radians =
    normalizeAngle(angle) * Math.PI / 180

  return {

    x: Math.sin(radians),

    y: 0,

    z: -Math.cos(radians)

  }

}

export function getDirectionLabel(angle) {

  const labels = [

    'Ön',

    'Sağ ön',

    'Sağ',

    'Sağ arka',

    'Arka',

    'Sol arka',

    'Sol',

    'Sol ön'

  ]

  return labels[
    Math.round(normalizeAngle(angle) / 45) % 8
  ]

}

// ==========================================
// GEOGRAPHIC COORDINATE VALIDATION
// ==========================================

function isValidCoordinate(coordinate) {

  return (

    Array.isArray(coordinate) &&

    coordinate.length >= 2 &&

    Number.isFinite(coordinate[0]) &&

    Number.isFinite(coordinate[1]) &&

    Math.abs(coordinate[0]) <= 90 &&

    Math.abs(coordinate[1]) <= 180

  )

}

function toRadians(degrees) {

  return degrees * Math.PI / 180

}

function toDegrees(radians) {

  return radians * 180 / Math.PI

}

// ==========================================
// INITIAL GEOGRAPHIC BEARING
// ==========================================

export function calculateGeographicBearing(

  origin,

  destination

) {

  if (

    !isValidCoordinate(origin) ||

    !isValidCoordinate(destination)

  ) {

    return null

  }

  const latitude1 = toRadians(origin[0])

  const latitude2 = toRadians(destination[0])

  const deltaLongitude = toRadians(

    destination[1] - origin[1]

  )

  const y =

    Math.sin(deltaLongitude) *

    Math.cos(latitude2)

  const x =

    Math.cos(latitude1) *

    Math.sin(latitude2) -

    Math.sin(latitude1) *

    Math.cos(latitude2) *

    Math.cos(deltaLongitude)

  // Bearing is undefined for coincident
  // or antipodal coordinates.

  if (Math.hypot(x, y) < 1e-12) {

    return null

  }

  const bearing = toDegrees(

    Math.atan2(y, x)

  )

  return normalizeAngle(bearing)

}

// ==========================================
// RELATIVE AUDIO ANGLE
// ==========================================

export function calculateRelativeAudioAngle(

  bearing,

  heading

) {

  if (

    !Number.isFinite(bearing) ||

    !Number.isFinite(heading)

  ) {

    return null

  }

  return normalizeAngle(

    bearing - heading

  )

}

// ==========================================
// GEOGRAPHIC COMPASS LABEL
// ==========================================

export function getCompassDirection(bearing) {

  if (!Number.isFinite(bearing)) {

    return 'Belirsiz'

  }

  const directions = [

    'Kuzey',

    'Kuzeydoğu',

    'Doğu',

    'Güneydoğu',

    'Güney',

    'Güneybatı',

    'Batı',

    'Kuzeybatı'

  ]

  return directions[

    Math.round(
      normalizeAngle(bearing) / 45
    ) % 8

  ]

}

// ==========================================
// COMPLETE SPATIAL AUDIO DIRECTION
// ==========================================

export function calculateSpatialDirection(

  origin,

  destination,

  heading

) {

  const bearing = calculateGeographicBearing(

    origin,

    destination

  )

  const relativeAngle = calculateRelativeAudioAngle(

    bearing,

    heading

  )

  if (relativeAngle === null) {

    return null

  }

  return {

    bearing,

    heading: normalizeAngle(heading),

    relativeAngle,

    compassDirection: getCompassDirection(
      bearing
    ),

    audioDirection: getDirectionLabel(
      relativeAngle
    ),

    audioPosition: angleToAudioPosition(
      relativeAngle
    )

  }

}