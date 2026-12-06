import {
  useState,
  useEffect,
  useMemo
} from 'react'

import {
  normalizeRoute,
  calculateCumulativeDistances,
  findClosestPointOnRoute
} from '../utils/routeUtils.js'

import {
  detectRouteTurns
} from '../utils/turnNavigation.js'

const AVAILABLE = import.meta.env.DEV

const WALKING_SPEED = 5 / 3.6

const SIMULATED_ACCURACY = 5

// Find an exact location along the route.

function pointAtDistance(
  points,
  cumulative,
  distance
) {

  if (points.length < 2) return null

  if (distance <= 0) return points[0]

  const total = cumulative.at(-1)

  if (distance >= total) {
    return points.at(-1)
  }

  for (let i = 1; i < points.length; i++) {

    if (cumulative[i] < distance) continue

    const length =
      cumulative[i] - cumulative[i - 1]

    if (length <= 0) continue

    const fraction =
      (distance - cumulative[i - 1]) /
      length

    const start = points[i - 1]
    const end = points[i]

    return {

      latitude:
        start.latitude +
        fraction *
        (end.latitude - start.latitude),

      longitude:
        start.longitude +
        fraction *
        (end.longitude - start.longitude)

    }

  }

  return points.at(-1)

}

// Generate a test position away from the route.

function createOffRoutePoint(point, coordinates) {

  const radians =
    point.latitude * Math.PI / 180

  const longitudeScale =
    Math.max(0.01, Math.cos(radians))

  let bestPoint = point
  let bestDeviation = 0

  for (const radius of [120, 200, 300]) {

    for (let angle = 0; angle < 360; angle += 45) {

      const direction = angle * Math.PI / 180

      const candidate = {

        latitude:
          point.latitude +
          Math.cos(direction) * radius / 111320,

        longitude:
          point.longitude +
          Math.sin(direction) * radius /
          (111320 * longitudeScale)

      }

      const match = findClosestPointOnRoute(
        candidate,
        coordinates
      )

      if (
        match &&
        match.distance > bestDeviation
      ) {

        bestPoint = candidate
        bestDeviation = match.distance

      }

      if (bestDeviation >= 100) {
        return bestPoint
      }

    }

  }

  return bestPoint

}

// ==========================================
// SIMULATION HOOK
// ==========================================

export default function useRouteSimulation(trail) {

  const [session, setSession] =
    useState(null)

  const coordinates = useMemo(() =>

    normalizeRoute(trail?.coordinates ?? []),

    [trail]

  )

  const cumulative = useMemo(() =>

    calculateCumulativeDistances(coordinates),

    [coordinates]

  )

  const totalDistance = cumulative.at(-1) ?? 0

  const turns = useMemo(() =>

    detectRouteTurns(coordinates),

    [coordinates]

  )

  const active = Boolean(

    AVAILABLE &&
    session &&
    trail &&
    session.trail === trail

  )

  const distance = active
    ? session.distance
    : 0

  const offRoute = active
    ? session.offRoute
    : false

  const auto = Boolean(

    active &&
    session.auto &&
    !offRoute &&
    distance < totalDistance

  )

  // Generate simulated position independently
  // of the real GPS recording system.

  const position = useMemo(() => {

    if (!active) return null

    const point = pointAtDistance(
      coordinates,
      cumulative,
      distance
    )

    if (!point) return null

    const result = offRoute

      ? createOffRoutePoint(
          point,
          coordinates
        )

      : point

    return {

      ...result,

      accuracy: SIMULATED_ACCURACY,

      altitude: null,

      speed: WALKING_SPEED,

      heading: null,

      simulated: true

    }

  }, [
    active,
    coordinates,
    cumulative,
    distance,
    offRoute
  ])

  // Automatic walking at 5 km/h.

  useEffect(() => {

    if (!auto) return

    const timer = setInterval(() => {

      setSession(previous => {

        if (
          !previous ||
          previous.trail !== trail ||
          !previous.auto ||
          previous.offRoute
        ) return previous

        return {

          ...previous,

          distance: Math.min(

            totalDistance,

            previous.distance + WALKING_SPEED

          )

        }

      })

    }, 1000)

    return () => clearInterval(timer)

  }, [auto, totalDistance, trail])

  function start() {

    if (
      !AVAILABLE ||
      !trail ||
      totalDistance <= 0
    ) return

    // Always start from the beginning of the route.

    const startDistance = 0

    setSession({

      trail,

      distance: startDistance,

      startDistance,

      auto: true,

      offRoute: false

    })

  }

  function stop() {

    setSession(null)

  }

  function toggleAuto() {

    setSession(previous => {

      if (!previous) return previous

      return {

        ...previous,

        auto: !previous.auto,

        offRoute: false

      }

    })

  }

  function step() {

    setSession(previous => {

      if (!previous) return previous

      return {

        ...previous,

        auto: false,

        offRoute: false,

        distance: Math.min(

          totalDistance,

          previous.distance + 10

        )

      }

    })

  }

  function toggleOffRoute() {

    setSession(previous => {

      if (!previous) return previous

      return {

        ...previous,

        auto: false,

        offRoute: !previous.offRoute

      }

    })

  }

  const walkedDistance = active

    ? Math.max(
        0,
        distance - session.startDistance
      )

    : 0

  return {

    available: AVAILABLE,

    active,

    auto,

    offRoute,

    position,

    distance,

    walkedDistance,

    elapsedSeconds:
      walkedDistance / WALKING_SPEED,

    totalDistance,

    turnCount: turns.length,

    start,

    stop,

    toggleAuto,

    step,

    toggleOffRoute

  }

}