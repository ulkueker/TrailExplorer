import {
  normalizeRoute,
  calculateCumulativeDistances,
  findClosestPointOnSegment
} from './routeUtils.js'

const toRadians = value => value * Math.PI / 180

const toDegrees = value => value * 180 / Math.PI

// Calculate geographic bearing.

export function calculateBearing(from, to) {

  const lat1 = toRadians(from.latitude)
  const lat2 = toRadians(to.latitude)

  const deltaLon = toRadians(
    to.longitude - from.longitude
  )

  const y =
    Math.sin(deltaLon) *
    Math.cos(lat2)

  const x =
    Math.cos(lat1) *
    Math.sin(lat2) -
    Math.sin(lat1) *
    Math.cos(lat2) *
    Math.cos(deltaLon)

  return (
    toDegrees(Math.atan2(y, x)) + 360
  ) % 360

}

// Calculate signed turn angle.

export function calculateTurnAngle(
  previous,
  current,
  next
) {

  const incoming =
    calculateBearing(previous, current)

  const outgoing =
    calculateBearing(current, next)

  return (
    outgoing - incoming + 540
  ) % 360 - 180

}

// Reduce small GPS geometry variations while
// retaining original coordinate indexes.

function simplifyIndexes(points, tolerance = 4) {

  if (points.length < 3) {
    return points.map((_, index) => index)
  }

  const keep = new Set([
    0,
    points.length - 1
  ])

  const stack = [
    [0, points.length - 1]
  ]

  while (stack.length) {

    const [start, end] = stack.pop()

    let maxDistance = tolerance
    let selected = -1

    for (let i = start + 1; i < end; i++) {

      const result =
        findClosestPointOnSegment(
          points[i],
          points[start],
          points[end]
        )

      if (
        result &&
        result.distance > maxDistance
      ) {

        maxDistance = result.distance
        selected = i

      }

    }

    if (selected !== -1) {

      keep.add(selected)

      stack.push([start, selected])
      stack.push([selected, end])

    }

  }

  return [...keep].sort((a, b) => a - b)

}

// Extract significant turns from route geometry.

export function detectRouteTurns(
  coordinates = []
) {

  const points = normalizeRoute(coordinates)

  if (points.length < 3) return []

  const cumulative =
    calculateCumulativeDistances(points)

  const indexes = simplifyIndexes(points)

  const turns = []

  for (let i = 1; i < indexes.length - 1; i++) {

    const previousIndex = indexes[i - 1]
    const currentIndex = indexes[i]
    const nextIndex = indexes[i + 1]

    const incomingDistance =
      cumulative[currentIndex] -
      cumulative[previousIndex]

    const outgoingDistance =
      cumulative[nextIndex] -
      cumulative[currentIndex]

    if (
      incomingDistance < 8 ||
      outgoingDistance < 8
    ) continue

    const angle = calculateTurnAngle(
      points[previousIndex],
      points[currentIndex],
      points[nextIndex]
    )

    // Ignore slight curves and uncertain U-turns.

    if (
      Math.abs(angle) < 45 ||
      Math.abs(angle) >= 165
    ) continue

    const turn = {

      id: `turn-${currentIndex}`,

      index: currentIndex,

      latitude:
        points[currentIndex].latitude,

      longitude:
        points[currentIndex].longitude,

      direction:
        angle > 0 ? 'right' : 'left',

      angle: Math.round(angle),

      distanceAlongRoute:
        cumulative[currentIndex]

    }

    const previousTurn = turns.at(-1)

    // Avoid duplicate nearby turns
    // in the same direction.

    if (
      previousTurn &&
      previousTurn.direction === turn.direction &&
      turn.distanceAlongRoute -
        previousTurn.distanceAlongRoute < 15
    ) {

      if (
        Math.abs(turn.angle) >
        Math.abs(previousTurn.angle)
      ) {
        turns[turns.length - 1] = turn
      }

      continue

    }

    turns.push(turn)

  }

  return turns

}

// Find the next turn ahead of the current
// projected position along the route.

export function getNextTurn(
  turns,
  completedDistance
) {

  if (!Number.isFinite(completedDistance)) {
    return null
  }

  return turns.find(turn =>
    turn.distanceAlongRoute >= completedDistance
  ) ?? null

}

// Select an announcement based on GPS quality.

export function getTurnCue(
  remainingDistance,
  accuracy,
  direction
) {

  if (
    !Number.isFinite(remainingDistance) ||
    remainingDistance < 0 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    accuracy > 10 ||
    !['right', 'left'].includes(direction)
  ) return null

  const side =
    direction === 'right'
      ? 'sağa'
      : 'sola'

  // Near the actual turning point.

  if (remainingDistance <= 5 && accuracy <= 5) {

    return {

      stage: 0,

      distance: 0,

      direction,

      message: `Güzergâh ${side} dönüyor.`

    }

  }

  // Avoid false precision with uncertain GPS.

  if (
    remainingDistance <= 15 &&
    accuracy > 5
  ) {

    return {

      stage: 15,

      distance: null,

      direction,

      message: `${direction === 'right'
        ? 'Sağa'
        : 'Sola'} dönüşe yaklaştınız.`

    }

  }

  // Calculate the current distance dynamically.

  const roundingStep =
    accuracy <= 5 ? 5 : 10

  const distance = Math.max(

    roundingStep,

    Math.round(
      remainingDistance / roundingStep
    ) * roundingStep

  )

  // These thresholds control announcement frequency.
  // They do not determine the spoken distance.

  const stage =
    remainingDistance <= 12.5 ? 10 :
    remainingDistance <= 17.5 ? 15 :
    remainingDistance <= 25 ? 20 :
    remainingDistance <= 50 ? 50 :
    remainingDistance <= 100 ? 100 :
    remainingDistance <= 200 ? 200 :
    remainingDistance <= 500 ? 500 :
    1000

  let distanceText =
    `${distance} metre`

  if (distance >= 1000) {

    const kilometers =
      Math.floor(distance / 1000)

    const meters =
      distance % 1000

    distanceText =
      `${kilometers} kilometre` +
      (meters > 0 ? ` ${meters} metre` : '')

  }

  return {

    stage,

    distance,

    direction,

    message:
      `Yaklaşık ${distanceText} sonra ${side} dönün.`

  }

}
