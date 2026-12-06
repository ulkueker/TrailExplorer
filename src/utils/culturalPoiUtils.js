import { haversineDistance } from './offlineRouting.js'

// ==========================================
// POI CATEGORY COLORS
// ==========================================

export const POI_COLORS = {

  nature: '#0d9488',

  culture: '#2563eb',

  heritage: '#b45309'

}

// ==========================================
// GPS VALIDATION
// ==========================================

export const MAX_POI_GPS_ACCURACY = 30

export function isValidPoiPosition(position, accuracy) {

  return (

    Boolean(position) &&

    Number.isFinite(position.latitude) &&

    Number.isFinite(position.longitude) &&

    Math.abs(position.latitude) <= 90 &&

    Math.abs(position.longitude) <= 180 &&

    Number.isFinite(accuracy) &&

    accuracy >= 0 &&

    accuracy <= MAX_POI_GPS_ACCURACY

  )

}

// ==========================================
// CALCULATE POI DISTANCES
// ==========================================

export function calculatePoiDistances(

  pois,

  position,

  accuracy

) {

  if (!isValidPoiPosition(position, accuracy)) {

    return []

  }

  const current = [

    position.latitude,

    position.longitude

  ]

  return pois.map(poi => {

    const distanceMeters = haversineDistance(

      current,

      poi.coordinates

    )

    // Conservative proximity classification.

    const insideTrigger =

      distanceMeters + accuracy <=
        poi.triggerRadius

    const outsideExit =

      distanceMeters - accuracy >
        poi.exitRadius

    return {

      ...poi,

      distanceMeters,

      insideTrigger,

      outsideExit,

      proximity: insideTrigger

        ? 'inside'

        : outsideExit

          ? 'outside'

          : 'nearby'

    }

  }).sort(

    (a, b) => a.distanceMeters - b.distanceMeters

  )

}

// ==========================================
// FORMAT DISTANCE
// ==========================================

export function formatPoiDistance(distance) {

  if (!Number.isFinite(distance)) {

    return '—'

  }

  if (distance >= 1000) {

    return `${(distance / 1000).toLocaleString(

      'tr-TR',

      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }

    )} km`

  }

  return `${Math.round(distance)} m`

}

// ==========================================
// CULTURAL POI VISIT STATE
// ==========================================

export function createPoiVisitState() {

  return {

    insideIds: [],

    events: [],

    sequence: 0

  }

}

// ==========================================
// ENTRY AND EXIT DETECTION
// ==========================================

export function advancePoiVisits(previous, distances) {

  // Invalid GPS must not reset existing visits.

  if (!distances.length) {
    return previous
  }

  const inside = new Set(previous.insideIds)

  const events = [...previous.events]

  let sequence = previous.sequence

  let changed = false

  for (const poi of distances) {

    // Exit only when confidently outside.

    if (poi.outsideExit && inside.has(poi.id)) {

      inside.delete(poi.id)

      changed = true

    }

    // Trigger only once per visit.

    if (poi.insideTrigger && !inside.has(poi.id)) {

      inside.add(poi.id)

      sequence++

      events.unshift({

        sequence,

        poiId: poi.id,

        name: poi.name,

        distanceMeters: poi.distanceMeters

      })

      changed = true

    }

  }

  if (!changed) {
    return previous
  }

  return {

    insideIds: [...inside],

    events: events.slice(0, 8),

    sequence

  }

}