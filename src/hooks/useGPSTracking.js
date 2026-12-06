
import {
  useState,
  useEffect,
  useRef,
  useMemo
} from 'react'

import {
  calculateDistance,
  calculateTotalDistance,
  calculateElevation,
  calculateAverageSpeed,
  calculatePace,
  toLeafletCoordinates,
  toDatabaseCoordinates
} from '../utils/geoUtils.js'
import { normalizeCoordinate } from '../utils/routeUtils.js'

// GPS filtreleme ayarları
const MAX_ACCURACY = 30
const MIN_DISTANCE = 5
const MAX_SPEED = 15
const GPS_TIMEOUT = 20000

export default function useGPSTracking() {
  const [status, setStatus] = useState('idle')
  const [points, setPoints] = useState([])
  const [currentPosition, setCurrentPosition] = useState(null)
  const [displayPosition, setDisplayPosition] = useState(null)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState(null)
  const [accuracy, setAccuracy] = useState(null)

  const watchIdRef = useRef(null)
  const pointsRef = useRef([])
  const statusRef = useRef('idle')
  const startedAtRef = useRef(null)
  const elapsedRef = useRef(0)
  const newSegmentRef = useRef(true)

  // GPS takibini durdur
  function clearGPSWatch() {
    setDisplayPosition(null)
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(
        watchIdRef.current
      )

      watchIdRef.current = null
    }
  }

  // GPS verisini işle
  function handlePosition(position) {
    if (statusRef.current !== 'recording') {
      return
    }

    const {
      latitude,
      longitude,
      altitude,
      accuracy: gpsAccuracy,
      speed,
      heading
    } = position.coords

    setAccuracy(
      Number.isFinite(gpsAccuracy) && gpsAccuracy >= 0
        ? gpsAccuracy
        : null
    )

    if (
      !Number.isFinite(gpsAccuracy) ||
      gpsAccuracy < 0
    ) {
      setDisplayPosition(null)
      setCurrentPosition(null)
      setError('Geçerli GPS doğruluğu bekleniyor...')
      return
    }

    if (
      !normalizeCoordinate({ latitude, longitude }) ||
      !Number.isFinite(position.timestamp) ||
      position.timestamp > Date.now() ||
      Date.now() - position.timestamp >= GPS_TIMEOUT
    ) {
      setDisplayPosition(null)
      setCurrentPosition(null)
      setError('Güncel ve geçerli GPS konumu bekleniyor...')
      return
    }

    const point = {
      latitude,
      longitude,
      altitude: altitude ?? null,
      accuracy: gpsAccuracy,
      speed: speed ?? null,
      heading: heading ?? null,
      timestamp: position.timestamp,
      segmentStart: newSegmentRef.current
    }

    // Approximate positions are visible on the map,
    // but never added to the recorded walking route.

    if (gpsAccuracy > MAX_ACCURACY) {

      setDisplayPosition(point)
      setCurrentPosition(null)

      setError(
        `Yaklaşık konum gösteriliyor (±${Math.round(gpsAccuracy)} m). Güvenilir GPS sinyali bekleniyor...`
      )

      return
    }

    const previousPoint =
      pointsRef.current[
        pointsRef.current.length - 1
      ]

    if (previousPoint && !newSegmentRef.current) {
      const distance = calculateDistance(
        previousPoint,
        point
      )

      const timeDifference =
        (point.timestamp - previousPoint.timestamp) / 1000

      // Geçersiz zaman farkını filtrele
      if (timeDifference <= 0) {
        return
      }

      const calculatedSpeed =
        distance / timeDifference

      // Gerçekçi olmayan GPS sıçramalarını filtrele
      if (calculatedSpeed > MAX_SPEED) {
        setDisplayPosition(null)
        setCurrentPosition(null)
        setError('GPS konumunda ani sıçrama algılandı. Bekleniyor...')
        return
      }

      // Canlı konumu güncelle, küçük hareketleri kayda ekleme
      if (distance < MIN_DISTANCE) {
        setError(null)
        setDisplayPosition(point)
        setCurrentPosition(point)
        return
      }
    }

    setError(null)
    setDisplayPosition(point)
    setCurrentPosition(point)
    newSegmentRef.current = false

    pointsRef.current = [
      ...pointsRef.current,
      point
    ]

    setPoints(pointsRef.current)
  }

  // GPS hatalarını yönet
  function handleGPSError(gpsError) {
    if (statusRef.current !== 'recording') return

    setDisplayPosition(null)
    setCurrentPosition(null)
    setAccuracy(null)
    switch (gpsError.code) {
      case 1:
        setError('Konum erişim izni reddedildi.')
        clearGPSWatch()

        if (startedAtRef.current !== null) {
          elapsedRef.current +=
            (Date.now() - startedAtRef.current) / 1000
        }

        startedAtRef.current = null
        statusRef.current = 'paused'

        setDuration(
          Math.floor(elapsedRef.current)
        )

        setStatus('paused')
        break

      case 2:
        setError('Konum bilgisi alınamıyor.')
        break

      case 3:
        setError('GPS bağlantısı zaman aşımına uğradı.')
        break

      default:
        setError('Bilinmeyen GPS hatası.')
    }
  }

  // GPS izlemeyi başlat
  function startGPSWatch() {
    clearGPSWatch()

    watchIdRef.current =
      navigator.geolocation.watchPosition(
        handlePosition,
        handleGPSError,
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: GPS_TIMEOUT
        }
      )
  }

  // Yeni yürüyüş başlat
  function startTracking() {
    if (statusRef.current !== 'idle') {
      return
    }

    if (!navigator.geolocation) {
      setError(
        'Tarayıcınız GPS takibini desteklemiyor.'
      )
      return
    }

    if (!window.isSecureContext) {
      setError(
        'GPS takibi için HTTPS veya localhost gereklidir.'
      )
      return
    }

    setError(null)
    setPoints([])
    setDuration(0)
    setAccuracy(null)
    setCurrentPosition(null)

    pointsRef.current = []
    elapsedRef.current = 0
    startedAtRef.current = Date.now()
    newSegmentRef.current = true

    statusRef.current = 'recording'
    setStatus('recording')

    startGPSWatch()
  }

  // Yürüyüşü duraklat
  function pauseTracking() {
    if (statusRef.current !== 'recording') {
      return
    }

    clearGPSWatch()

    if (startedAtRef.current !== null) {
      elapsedRef.current +=
        (Date.now() - startedAtRef.current) / 1000
    }

    startedAtRef.current = null
    statusRef.current = 'paused'

    setDuration(
      Math.floor(elapsedRef.current)
    )

    setStatus('paused')
  }

  // Yürüyüşe devam et
  function resumeTracking() {
    if (statusRef.current !== 'paused') {
      return
    }

    setError(null)
    setCurrentPosition(null)
    setAccuracy(null)

    startedAtRef.current = Date.now()
    newSegmentRef.current = true

    statusRef.current = 'recording'
    setStatus('recording')

    startGPSWatch()
  }

  // Yürüyüşü bitir
  function stopTracking() {
    if (
      statusRef.current !== 'recording' &&
      statusRef.current !== 'paused'
    ) {
      return
    }

    clearGPSWatch()

    if (
      statusRef.current === 'recording' &&
      startedAtRef.current !== null
    ) {
      elapsedRef.current +=
        (Date.now() - startedAtRef.current) / 1000
    }

    startedAtRef.current = null
    statusRef.current = 'finished'

    setDuration(
      Math.floor(elapsedRef.current)
    )

    setError(null)
    setStatus('finished')
  }

  // Yürüyüş verilerini sıfırla
  function resetTracking() {
    clearGPSWatch()

    pointsRef.current = []
    startedAtRef.current = null
    elapsedRef.current = 0
    newSegmentRef.current = true
    statusRef.current = 'idle'

    setPoints([])
    setDuration(0)
    setCurrentPosition(null)
    setAccuracy(null)
    setError(null)
    setStatus('idle')
  }

  // Yeni bir ölçüm gelmezse eski konumu haritadan kaldır
  useEffect(() => {
    if (status !== 'recording' || !currentPosition) return

    const timeout = setTimeout(() => {
      setCurrentPosition(position => position === currentPosition ? null : position)
    }, Math.max(0, currentPosition.timestamp + GPS_TIMEOUT - Date.now()))

    return () => clearTimeout(timeout)
  }, [status, currentPosition])

  // Expire approximate and precise display positions.

  useEffect(() => {

    if (
      status !== 'recording' ||
      !displayPosition
    ) return

    const timeout = setTimeout(() => {

      setDisplayPosition(previous =>
        previous === displayPosition
          ? null
          : previous
      )

    }, Math.max(
      0,
      displayPosition.timestamp +
      GPS_TIMEOUT -
      Date.now()
    ))

    return () => clearTimeout(timeout)

  }, [status, displayPosition])

  // Aktif yürüyüş süresini güncelle
  useEffect(() => {
    if (status !== 'recording') {
      return
    }

    const interval = setInterval(() => {
      if (startedAtRef.current === null) {
        return
      }

      const currentElapsed =
        (Date.now() - startedAtRef.current) / 1000

      setDuration(
        Math.floor(
          elapsedRef.current + currentElapsed
        )
      )
    }, 1000)

    return () => clearInterval(interval)
  }, [status])

  // Component kapatıldığında GPS takibini temizle
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(
          watchIdRef.current
        )

        watchIdRef.current = null
      }
    }
  }, [])

  // Yürüyüş istatistiklerini hesapla
  const statistics = useMemo(() => {
    const distance =
      calculateTotalDistance(points)

    const elevation =
      calculateElevation(points)

    return {
      distance,
      distanceKm: distance / 1000,
      duration,

      averageSpeed: calculateAverageSpeed(
        distance,
        duration
      ),

      pace: calculatePace(
        distance,
        duration
      ),

      elevationGain: elevation.gain,
      elevationLoss: elevation.loss,
      maxElevation: elevation.maxElevation,
      minElevation: elevation.minElevation,

      pointCount: points.length
    }
  }, [points, duration])

  // Harita koordinatları
  const coordinates = useMemo(() => {
    return toLeafletCoordinates(points)
  }, [points])

  // Duraklatılan bölümleri ayrı çiz
  const segments = useMemo(() => {
    const result = []

    for (const point of points) {
      if (
        point.segmentStart ||
        result.length === 0
      ) {
        result.push([])
      }

      result[result.length - 1].push([
        point.latitude,
        point.longitude
      ])
    }

    return result
  }, [points])

  // Veri tabanı koordinatları
  const databaseCoordinates = useMemo(() => {
    return toDatabaseCoordinates(points)
  }, [points])

  return {
    status,
    points,
    coordinates,
    segments,
    databaseCoordinates,
    currentPosition,
    displayPosition,
    duration,
    accuracy,
    error,
    statistics,

    isRecording: status === 'recording',
    isPaused: status === 'paused',
    isFinished: status === 'finished',

    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    resetTracking
  }
}
