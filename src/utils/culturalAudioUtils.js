import {
  calculateSpatialDirection
} from './spatialAudioUtils.js'

export function getPendingCulturalEvent(
  visitState,
  distances,
  lastSeen
) {

  if (!distances.length) {
    return null
  }

  const events = visitState.events
    .filter(event => event.sequence > lastSeen)
    .sort((a, b) => a.sequence - b.sequence)

  for (const event of events) {

    const poi = distances.find(
      item => item.id === event.poiId
    )

    if (
      poi &&
      poi.audioReady &&
      !poi.outsideExit &&
      visitState.insideIds.includes(poi.id)
    ) {

      return {
        event,
        poi
      }

    }

  }

  return null

}

export function getCulturalAudioDirection(
  poi,
  position,
  accuracy,
  heading
) {

  if (
    !poi ||
    !position ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    accuracy > 30 ||
    !Number.isFinite(poi.distanceMeters) ||
    poi.distanceMeters <= Math.max(accuracy, 1)
  ) {

    return null

  }

  return calculateSpatialDirection(

    [
      position.latitude,
      position.longitude
    ],

    poi.coordinates,

    heading

  )

}