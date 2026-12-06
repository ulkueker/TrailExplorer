import {
  beginNavigationSpeech,
  finishNavigationSpeech,
  clearNavigationSpeech
} from '../utils/audioPriority.js'

import {
  useState,
  useEffect,
  useRef,
  useMemo
} from 'react'

import {
  Volume2,
  VolumeX,
  PlayCircle,
  AlertTriangle
} from 'lucide-react'

import {
  detectRouteTurns,
  getNextTurn,
  getTurnCue
} from '../utils/turnNavigation.js'

import {
  calculateCumulativeDistances
} from '../utils/routeUtils.js'

// ==========================================
// SPEECH SYNTHESIS
// ==========================================

function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  )
}

function getTurkishVoice() {

  if (!isSpeechSupported()) return null

  return window.speechSynthesis
    .getVoices()
    .find(voice =>
      voice.lang.toLowerCase().startsWith('tr') &&
      voice.localService
    ) ?? null

}

function stopSpeech() {

  if (isSpeechSupported()) {
    try {

      window.speechSynthesis.cancel()

    } finally {

      clearNavigationSpeech()

    }
  }

}

function speakTurkish(text, onError) {

  const voice = getTurkishVoice()

  if (!voice) {

    onError?.(
      'Yerel Türkçe ses motoru bulunamadı.'
    )

    return false

  }

  const utterance =
    new SpeechSynthesisUtterance(text)

  utterance.lang = 'tr-TR'
  utterance.voice = voice
  utterance.rate = 0.95
  utterance.pitch = 1
  utterance.volume = 1

  const speechToken = beginNavigationSpeech()

  utterance.onend = () => {

    finishNavigationSpeech(speechToken)

  }

  utterance.onerror = event => {

    finishNavigationSpeech(speechToken)

    if (
      event.error === 'canceled' ||
      event.error === 'interrupted'
    ) return

    onError?.(
      `Seslendirme hatası: ${event.error}`
    )

  }

  try {

    window.speechSynthesis.cancel()

    window.speechSynthesis.speak(utterance)

    return true

  } catch (error) {

    finishNavigationSpeech(speechToken)

    onError?.(error.message)

    return false

  }

}

// ==========================================
// VOICE NAVIGATION
// ==========================================

export default function VoiceNavigation({

  following,

  gpsError = null,

  isRecording = false,

  isPaused = false

}) {

  const [enabled, setEnabled] =
    useState(false)

  const [voiceName, setVoiceName] =
    useState('')

  const [error, setError] =
    useState('')

  const lastStatusRef = useRef(null)

  const turnStateRef = useRef({

    anchor: null,

    direction: 0,

    announced: new Map(),

    lastAt: 0

  })

  const referenceCoordinates =
    following?.referenceCoordinates

  const routeTurns = useMemo(() =>

    detectRouteTurns(
      referenceCoordinates ?? []
    ),

    [referenceCoordinates]

  )

  const progress = following?.progress

  const accuracy = following?.gpsAccuracy

  const hasReliableGPS =
    !gpsError &&
    Boolean(progress) &&
    Number.isFinite(accuracy) &&
    accuracy >= 0 &&
    accuracy <= 30

  // ========================================
  // DETERMINE NAVIGATION STATUS
  // ========================================

  let navigationStatus = 'idle'

  if (isPaused) {

    navigationStatus = 'paused'

  } else if (isRecording) {

    if (!hasReliableGPS) {

      navigationStatus = 'weak-gps'

    } else if (progress.isOffRoute) {

      navigationStatus = 'off-route'

    } else if (
      progress.isNearFinish &&
      accuracy <= 10
    ) {

      navigationStatus = 'near-finish'

    } else {

      navigationStatus = 'on-route'

    }

  }

  const deviationDistance =
    progress?.deviationDistance ?? 0

  const completedDistance =
    progress?.completedDistance ?? null

  const normalizedPosition =
    following?.normalizedPosition

  const turnGPSReady =

    navigationStatus === 'on-route' &&

    Number.isFinite(accuracy) &&

    accuracy <= 10 &&

    deviationDistance <= Math.min(
      20,
      Math.max(8, accuracy * 2)
    )

  const nextTurn = turnGPSReady

    ? getNextTurn(
        routeTurns,
        completedDistance
      )

    : null

  const remainingToTurn = nextTurn

    ? Math.max(
        0,
        nextTurn.distanceAlongRoute -
          completedDistance
      )

    : null

  // ========================================
  const currentTurnCue = useMemo(() => {

    if (!nextTurn) return null

    return getTurnCue(
      remainingToTurn,
      accuracy,
      nextTurn.direction
    )

  }, [nextTurn, remainingToTurn, accuracy])

  // DEVELOPMENT GPS SIMULATION

  useEffect(() => {

    if (!import.meta.env.DEV) return

    if (
      !referenceCoordinates ||
      referenceCoordinates.length < 2
    ) return

    const cumulative =
      calculateCumulativeDistances(
        referenceCoordinates
      )

    console.table(routeTurns.map(turn => ({
      turn: turn.id,
      direction: turn.direction,
      angle: turn.angle,
      distance_m: Math.round(
        turn.distanceAlongRoute
      )
    })))

    const firstTurn = routeTurns[0]

    if (!firstTurn) {

      console.warn(
        'No significant turn detected.'
      )

      return
    }

    function pointAtDistance(distance) {

      const points = referenceCoordinates

      for (let i = 1; i < points.length; i++) {

        if (cumulative[i] < distance) {
          continue
        }

        const segmentLength =
          cumulative[i] -
          cumulative[i - 1]

        if (segmentLength <= 0) continue

        const fraction =
          (distance - cumulative[i - 1]) /
          segmentLength

        const start = points[i - 1]
        const end = points[i]

        return {

          latitude: (
            start.latitude +
            fraction *
              (end.latitude - start.latitude)
          ).toFixed(8),

          longitude: (
            start.longitude +
            fraction *
              (end.longitude - start.longitude)
          ).toFixed(8)

        }

      }

      return null

    }

    const testPoints = []

    const distances = [
      110, 90, 70, 50, 35, 20, 15, 10, 5, 0
    ]

    for (const remaining of distances) {

      const distance =
        firstTurn.distanceAlongRoute -
        remaining

      if (distance < 0) continue

      const point = pointAtDistance(distance)

      if (!point) continue

      testPoints.push({

        step: testPoints.length + 1,

        remaining_m: remaining,

        ...point,

        accuracy: 5

      })

    }

    console.log(
      'EXACT GPS SIMULATION POINTS'
    )

    console.table(testPoints)

  }, [referenceCoordinates, routeTurns])

  // DEVELOPMENT NAVIGATION DIAGNOSTICS

  useEffect(() => {

    if (
      !import.meta.env.DEV ||
      !enabled ||
      !isRecording
    ) return

    console.log('NAVIGATION DEBUG', {

      gpsAccuracy: accuracy,

      deviationMeters: deviationDistance,

      gpsReady: turnGPSReady,

      detectedTurns: routeTurns.length,

      completedDistance,

      nextDirection:
        nextTurn?.direction ?? null,

      remainingToTurn,

      navigationStatus

    })

  }, [

    enabled,

    isRecording,

    accuracy,

    deviationDistance,

    turnGPSReady,

    routeTurns,

    completedDistance,

    nextTurn,

    remainingToTurn,

    navigationStatus

  ])

  // ========================================
  // LOAD AVAILABLE VOICES
  // ========================================

  useEffect(() => {

    if (!isSpeechSupported()) return

    function updateVoices() {

      const voice = getTurkishVoice()

      setVoiceName(voice?.name ?? '')

    }

    updateVoices()

    window.speechSynthesis.addEventListener(
      'voiceschanged',
      updateVoices
    )

    return () => {

      window.speechSynthesis.removeEventListener(
        'voiceschanged',
        updateVoices
      )

    }

  }, [])

  // ========================================
  // TOGGLE VOICE NAVIGATION
  // ========================================

  function toggleVoice() {

    setError('')

    if (enabled) {

      stopSpeech()

      setEnabled(false)

      lastStatusRef.current = null

      return

    }

    if (!getTurkishVoice()) {

      setError(
        'Cihazınızda yerel Türkçe ses bulunamadı.'
      )

      return

    }

    const started = speakTurkish(
      'Sesli navigasyon etkinleştirildi.',
      setError
    )

    if (started) {

      lastStatusRef.current = null

      setEnabled(true)

    }

  }

  // ========================================
  // TEST SPEECH
  // ========================================

  function testVoice() {

    setError('')

    speakTurkish(

      'Trail Explorer ses testi. ' +
      'Elli metre sonra sağa dönün. ' +
      'Yirmi metre sonra sola dönün. ' +
      'Ses testi tamamlandı.',

      setError

    )

  }

  // ========================================
  // AUTOMATIC VOICE NOTIFICATIONS
  // ========================================

  useEffect(() => {

    if (!enabled) return

    const previous = lastStatusRef.current

    if (navigationStatus === 'idle') {

      lastStatusRef.current = null

      if (previous !== null) {
        stopSpeech()
      }

      return

    }

    // Do not repeat the same notification.

    if (previous === navigationStatus) {
      return
    }

    lastStatusRef.current = navigationStatus

    let message = ''

    switch (navigationStatus) {

      case 'paused':

        message = 'Navigasyon duraklatıldı.'

        break

      case 'weak-gps':

        message =
          'Güvenilir GPS konumu bekleniyor. ' +
          'Konum doğruluğu yetersiz olabilir.'

        break

      case 'off-route':

        message =
          `Rotadan yaklaşık ${
            Math.round(deviationDistance / 10) * 10
          } metre uzaklaştınız. ` +
          'Çevrenizi kontrol edin ve güvenli ' +
          'bir güzergah kullanarak rotaya dönün.'

        break

      case 'on-route':

        if (previous === 'off-route') {

          message =
            'Tekrar doğru güzergâhtasınız.'

        } else if (previous === 'paused') {

          message =
            'Navigasyon devam ediyor.'

        } else if (previous === 'weak-gps') {

          message =
            'Güvenilir GPS konumu alındı. ' +
            'Rota takibi devam ediyor.'

        } else if (previous === null) {

          message =
            'Navigasyon başlatıldı. ' +
            'Doğru güzergâhtasınız.'

        }

        break

      case 'near-finish':

        message =
          'Bitiş noktasına yaklaştınız. ' +
          'Konumunuzu kontrol edin.'

        break

      default:
        break

    }

    if (message) {

      speakTurkish(message, setError)

    }

  }, [

    enabled,

    navigationStatus,

    deviationDistance

  ])

  // ========================================
  // TURN-BY-TURN ANNOUNCEMENTS
  // ========================================

  useEffect(() => {

    turnStateRef.current = {

      anchor: null,

      direction: 0,

      announced: new Map(),

      lastAt: 0

    }

  }, [referenceCoordinates])

  useEffect(() => {

    const state = turnStateRef.current

    if (!enabled || navigationStatus === 'idle') {

      state.anchor = null
      state.direction = 0
      state.announced.clear()
      state.lastAt = 0

      return

    }

    if (
      !turnGPSReady ||
      !normalizedPosition ||
      !Number.isFinite(completedDistance)
    ) {

      state.anchor = null
      state.direction = 0

      return

    }

    // Confirm movement along the route before
    // announcing directional instructions.

    if (state.anchor === null) {

      state.anchor = completedDistance

      return

    }

    const movement =
      completedDistance - state.anchor

    const movementThreshold =
      Math.max(8, accuracy * 1.5)

    if (
      Math.abs(movement) >= movementThreshold
    ) {

      state.direction =
        movement > 0 ? 1 : -1

      state.anchor = completedDistance

    }

    if (
      state.direction !== 1 ||
      !nextTurn
    ) return

    const cue = currentTurnCue

    if (!cue) return

    const previousStage =
      state.announced.get(nextTurn.id)

    // Do not repeat an announcement when GPS
    // fluctuates around the same distance.

    if (
      previousStage !== undefined &&
      previousStage <= cue.stage
    ) return

    if (
      Date.now() - state.lastAt < 4000 ||
      !isSpeechSupported() ||
      window.speechSynthesis.speaking ||
      window.speechSynthesis.pending
    ) return

    if (speakTurkish(cue.message, setError)) {

      state.announced.set(
        nextTurn.id,
        cue.stage
      )

      state.lastAt = Date.now()

    }

  }, [

    enabled,

    navigationStatus,

    turnGPSReady,

    normalizedPosition,

    completedDistance,

    nextTurn,

    remainingToTurn,

    accuracy,

    currentTurnCue

  ])

  // ========================================
  // STOP SPEECH ON UNMOUNT
  // ========================================

  useEffect(() => {

    return () => stopSpeech()

  }, [])

  // ========================================
  // DISPLAY STATUS
  // ========================================

  const statusMessages = {

    idle: 'Yürüyüşün başlatılması bekleniyor.',

    paused: 'Navigasyon duraklatıldı.',

    'weak-gps': 'Güvenilir GPS sinyali bekleniyor.',

    'off-route': 'Rotadan uzaklaştınız.',

    'on-route': 'Doğru güzergâhtasınız.',

    'near-finish': 'Bitiş noktasına yaklaştınız.'

  }

  const VoiceIcon = enabled
    ? Volume2
    : VolumeX

  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <section className="voice-navigation">

      <div className="voice-navigation-header">

        <VoiceIcon size={23} />

        <div className="voice-navigation-title">

          <strong>Sesli Navigasyon</strong>

          <span>

            {enabled
              ? 'Sesli yönlendirme açık'
              : 'Sesli yönlendirme kapalı'}

          </span>

        </div>

        <button

          type="button"

          role="switch"

          aria-checked={enabled}

          aria-label="Sesli navigasyon"

          className={`voice-switch ${
            enabled ? 'enabled' : ''
          }`}

          onClick={toggleVoice}

        >

          <span />

        </button>

      </div>

      <div className="voice-engine-info">

        {voiceName

          ? `${voiceName} · Yerel ses`

          : 'Yerel Türkçe ses motoru bekleniyor.'}

      </div>

      {enabled && (

        <div

          className="voice-navigation-status"

          role="status"

        >

          {statusMessages[navigationStatus]}

          {nextTurn && currentTurnCue && (

            <div
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px solid #d1edda'
              }}
            >

              <strong
                style={{
                  display: 'block',
                  fontSize: 20,
                  marginBottom: 6
                }}
              >

                {nextTurn.direction === 'right'
                  ? '↱'
                  : '↰'}

                {' '}

                {currentTurnCue.distance === null
                  ? 'Dönüşe yaklaştınız'
                  : currentTurnCue.distance === 0
                    ? 'Dönüş noktası'
                    : `${currentTurnCue.distance} m`}

              </strong>

              <strong>

                {currentTurnCue.message}

              </strong>

              <p style={{
                fontSize: 11,
                marginTop: 7
              }}>

                GPS doğruluğu:
                {' '}
                ±{Math.round(accuracy)} m

              </p>

              <button
                type="button"
                className="voice-test-button"
                style={{ marginTop: 10 }}
                onClick={() => {

                  setError('')

                  speakTurkish(
                    currentTurnCue.message,
                    setError
                  )

                }}
              >

                <Volume2 size={17} />

                Komutu Tekrarla

              </button>

            </div>

          )}

        </div>

      )}

      {error && (

        <div
          className="voice-navigation-error"
          role="alert"
        >

          <AlertTriangle size={17} />

          <span>{error}</span>

        </div>

      )}

      <button

        type="button"

        className="voice-test-button"

        onClick={testVoice}

      >

        <PlayCircle size={17} />

        Sesi Test Et

      </button>

    </section>

  )

}