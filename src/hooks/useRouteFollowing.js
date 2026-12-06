
import { useMemo } from 'react'

import {
  normalizeCoordinate,
  normalizeRoute,
  calculateRouteDistance,
  calculateRouteProgress,
  getRouteStatus,
  formatRouteDistance,
  DEFAULT_OFF_ROUTE_THRESHOLD
} from '../utils/routeUtils.js'

// ==========================================
// TRAILEXPLORER - LIVE ROUTE FOLLOWING
// ==========================================

const MAX_GPS_ACCURACY = 50

const MAX_OFF_ROUTE_THRESHOLD = 100

// ==========================================
// CANLI ROTA TAKİP HOOK'U
// ==========================================

export default function useRouteFollowing({
  trail = null,
  currentPosition = null,
  isActive = false,
  gpsAccuracy = null,
  offRouteThreshold = DEFAULT_OFF_ROUTE_THRESHOLD
} = {}) {

  // ========================================
  // 1. REFERANS ROTAYI HAZIRLA
  // ========================================

  const referenceCoordinates = useMemo(() => {
    return normalizeRoute(
      trail?.coordinates ?? []
    )
  }, [trail])

  // ========================================
  // 2. ROTA GEÇERLİLİĞİNİ KONTROL ET
  // ========================================

  const hasValidRoute =
    referenceCoordinates.length >= 2

  // ========================================
  // 3. TOPLAM REFERANS ROTA MESAFESİ
  // ========================================

  const totalRouteDistance = useMemo(() => {
    return calculateRouteDistance(
      referenceCoordinates
    )
  }, [referenceCoordinates])

  // ========================================
  // 4. GPS KONUMUNU HAZIRLA
  // ========================================

  const normalizedPosition = useMemo(() => {
    return normalizeCoordinate(
      currentPosition
    )
  }, [currentPosition])

  // ========================================
  // 5. GPS DOĞRULUĞUNU KONTROL ET
  // ========================================

  const accuracy = Number.isFinite(gpsAccuracy)
    ? gpsAccuracy
    : Number.isFinite(currentPosition?.accuracy)
      ? currentPosition.accuracy
      : null

  const hasGoodAccuracy =
    accuracy !== null &&
    accuracy >= 0 &&
    accuracy <= MAX_GPS_ACCURACY

  // ========================================
  // 6. DİNAMİK SAPMA TOLERANSI
  // ========================================

  const baseThreshold =
    Number.isFinite(offRouteThreshold) &&
    offRouteThreshold > 0
      ? offRouteThreshold
      : DEFAULT_OFF_ROUTE_THRESHOLD

  const dynamicThreshold = Math.min(
    MAX_OFF_ROUTE_THRESHOLD,
    Math.max(
      baseThreshold,
      hasGoodAccuracy ? accuracy * 2 : 0
    )
  )

  // ========================================
  // 7. CANLI ROTA İLERLEMESİ
  // ========================================

  const progress = useMemo(() => {

    if (
      !isActive ||
      !hasValidRoute ||
      !normalizedPosition ||
      !hasGoodAccuracy
    ) {
      return null
    }

    return calculateRouteProgress(
      normalizedPosition,
      referenceCoordinates,
      dynamicThreshold
    )

  }, [
    isActive,
    hasValidRoute,
    normalizedPosition,
    hasGoodAccuracy,
    referenceCoordinates,
    dynamicThreshold
  ])

  // ========================================
  // 8. ROTA TAKİP DURUMU
  // ========================================

  const status = useMemo(() => {

    if (!isActive) {
      return {
        type: 'idle',
        message: 'Rota takibi başlatılmadı.'
      }
    }

    if (!hasValidRoute) {
      return {
        type: 'error',
        message: 'Geçerli bir rota bulunamadı.'
      }
    }

    if (!normalizedPosition) {
      return {
        type: 'waiting',
        message: 'GPS konumu bekleniyor...'
      }
    }

    if (!hasGoodAccuracy) {
      return {
        type: 'warning',
        message: 'GPS doğruluğu yetersiz.'
      }
    }

    return getRouteStatus(progress)

  }, [
    isActive,
    hasValidRoute,
    normalizedPosition,
    hasGoodAccuracy,
    progress
  ])

  // ========================================
  // 9. KULLANICI İÇİN BİÇİMLENDİRİLMİŞ
  //    ROTA İSTATİSTİKLERİ
  // ========================================

  const formattedStats = useMemo(() => {

    return {
      totalDistance:
        formatRouteDistance(totalRouteDistance),

      completedDistance:
        progress
          ? formatRouteDistance(
              progress.completedDistance
            )
          : '—',

      remainingDistance:
        progress
          ? formatRouteDistance(
              progress.remainingDistance
            )
          : '—',

      deviationDistance:
        progress
          ? formatRouteDistance(
              progress.deviationDistance
            )
          : '—',

      distanceToStart:
        progress
          ? formatRouteDistance(
              progress.distanceToStart
            )
          : '—',

      distanceToFinish:
        progress
          ? formatRouteDistance(
              progress.distanceToFinish
            )
          : '—',

      progressPercentage:
        progress
          ? Math.round(progress.progressPercentage)
          : 0
    }

  }, [progress, totalRouteDistance])

  // ========================================
  // 10. BAŞLANGIÇ VE BİTİŞ NOKTALARI
  // ========================================

  const startPoint = hasValidRoute
    ? referenceCoordinates[0]
    : null

  const endPoint = hasValidRoute
    ? referenceCoordinates[
        referenceCoordinates.length - 1
      ]
    : null

  // ========================================
  // 11. HARİTA İÇİN KOORDİNATLAR
  // ========================================

  const mapCoordinates = useMemo(() => {
    return referenceCoordinates.map(point => [
      point.latitude,
      point.longitude
    ])
  }, [referenceCoordinates])

  const closestMapPoint = progress?.closestPoint
    ? [
        progress.closestPoint.latitude,
        progress.closestPoint.longitude
      ]
    : null

  // ========================================
  // 12. HOOK ÇIKTILARI
  // ========================================

  return {
    trail,

    isActive,

    hasValidRoute,

    hasGoodAccuracy,

    gpsAccuracy: accuracy,

    referenceCoordinates,

    mapCoordinates,

    normalizedPosition,

    totalRouteDistance,

    dynamicThreshold,

    progress,

    status,

    formattedStats,

    startPoint,

    endPoint,

    closestMapPoint,

    isOffRoute:
      progress?.isOffRoute ?? false,

    isNearFinish:
      progress?.isNearFinish ?? false,

    progressPercentage:
      progress?.progressPercentage ?? 0
  }
}
