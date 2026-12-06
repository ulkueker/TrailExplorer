import {
  normalizeAngle
} from './spatialAudioUtils.js'

export const HEADING_TIMEOUT = 3000

export function readDeviceHeading(
  event,
  screenAngle = 0
) {

  if (!event) return null

  // Pilot implementation: standard screen orientation.

  if (
    !Number.isFinite(screenAngle) ||
    normalizeAngle(screenAngle) !== 0
  ) {
    return null
  }

  // Reject unsupported device positions.
  // Keep the device approximately horizontal.

  if (
    !Number.isFinite(event.beta) ||
    !Number.isFinite(event.gamma) ||
    Math.abs(event.beta) > 30 ||
    Math.abs(event.gamma) > 30
  ) {
    return null
  }

  // Safari / WebKit compass support.

  if (Number.isFinite(event.webkitCompassHeading)) {

    const heading = event.webkitCompassHeading

    const accuracy = event.webkitCompassAccuracy

    if (heading < 0 || heading > 360) {
      return null
    }

    if (
      Number.isFinite(accuracy) &&
      (accuracy < 0 || accuracy > 30)
    ) {
      return null
    }

    return {
      heading: normalizeAngle(heading),
      source: 'webkit-compass',
      accuracy: Number.isFinite(accuracy)
        ? accuracy
        : null
    }

  }

  // Standard absolute device orientation.

  if (
    event.absolute !== true ||
    !Number.isFinite(event.alpha) ||
    event.alpha < 0 ||
    event.alpha > 360
  ) {
    return null
  }

  return {
    heading: normalizeAngle(360 - event.alpha),
    source: 'absolute-orientation',
    accuracy: null
  }

}

// Smooth changes across the 0/360 degree boundary.

export function smoothHeading(
  previous,
  next,
  factor = 0.3
) {

  if (!Number.isFinite(next)) {
    return null
  }

  if (!Number.isFinite(previous)) {
    return normalizeAngle(next)
  }

  const weight = Math.max(
    0,
    Math.min(1, factor)
  )

  const delta =
    normalizeAngle(next - previous + 180) - 180

  return normalizeAngle(
    previous + delta * weight
  )

}

export function getScreenAngle() {

  if (typeof window === 'undefined') {
    return 0
  }

  const angle = window.screen?.orientation?.angle

  if (Number.isFinite(angle)) {
    return angle
  }

  if (Number.isFinite(window.orientation)) {
    return window.orientation
  }

  return 0

}