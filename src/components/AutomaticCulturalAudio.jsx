import useDeviceHeading from '../hooks/useDeviceHeading.js'
import {
  useState,
  useRef,
  useEffect
} from 'react'

import {
  Headphones,
  Compass,
  Volume2,
  Square,
  Info
} from 'lucide-react'

import {
  SpatialAudioEngine
} from '../utils/spatialAudioEngine.js'

import {
  getPendingCulturalEvent,
  getCulturalAudioDirection
} from '../utils/culturalAudioUtils.js'

import {
  getCompassDirection
} from '../utils/spatialAudioUtils.js'

export default function AutomaticCulturalAudio({

  enabled,

  onToggle,

  visitState,

  distances,

  position,

  accuracy

}) {

  const sessionRef = useRef({

    engine: null,

    active: null,

    lastSeen: 0,

    generation: 0

  })

  const [manualHeading, setManualHeading] = useState(0)

  const sensor = useDeviceHeading()

  const heading = sensor.active
    ? sensor.reading?.heading ?? null
    : manualHeading

  const [volume, setVolume] = useState(0.6)

  const [status, setStatus] = useState('idle')

  const [activePoiId, setActivePoiId] =
    useState(null)

  const [message, setMessage] = useState('')

  const [error, setError] = useState('')

  const activePoi = distances.find(
    poi => poi.id === activePoiId
  )

  const direction = getCulturalAudioDirection(

    activePoi,

    position,

    accuracy,

    heading

  )

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {

    const session = sessionRef.current

    return () => {

      session.generation++

      session.active = null

      const engine = session.engine

      session.engine = null

      engine?.close().catch(console.error)

    }

  }, [])

  // ==========================================
  // ENABLE / DISABLE
  // ==========================================

  async function toggleAudioGuide() {

    const session = sessionRef.current

    if (enabled) {

      sensor.stop()

      session.generation++

      session.active = null

      session.lastSeen = 0

      const engine = session.engine

      session.engine = null

      engine?.close().catch(console.error)

      setActivePoiId(null)

      setStatus('idle')

      setMessage('')

      setError('')

      onToggle()

      return

    }

    const generation = ++session.generation

    setError('')

    setStatus('unlocking')

    try {

      if (!session.engine) {

        session.engine = new SpatialAudioEngine()

      }

      session.engine.setVolume(volume)

      // Unlock Web Audio using a user gesture.

      await session.engine.initialize()

      if (generation !== session.generation) {
        return
      }

      session.lastSeen = 0

      session.active = null

      setStatus('ready')

      setMessage(
        'Kültürel noktalara yaklaşman bekleniyor.'
      )

      onToggle()

    } catch (error) {

      if (generation !== session.generation) {
        return
      }

      const engine = session.engine

      session.engine = null

      engine?.close().catch(console.error)

      setStatus('idle')

      setError(error.message)

    }

  }

  // ==========================================
  // VOLUME CONTROL
  // ==========================================

  function changeVolume(value) {

    setVolume(value)

    sessionRef.current.engine?.setVolume(value)

  }

  // ==========================================
  // AUTOMATIC PLAYBACK AND LIVE DIRECTION
  // ==========================================

  useEffect(() => {

    if (!enabled) return

    const timer = setTimeout(() => {

      const session = sessionRef.current

      const engine = session.engine

      if (!engine) return

      // Update the sound direction while playing.

      if (session.active) {

        const poi = distances.find(
          item => item.id === session.active.poiId
        )

        const currentDirection =
          getCulturalAudioDirection(

            poi,

            position,

            accuracy,

            heading

          )

        engine.setDirection(

          currentDirection?.relativeAngle ?? 0

        )

        return

      }

      // Do not start a narration with invalid GPS.

      if (!distances.length) {
        return
      }

      const pending = getPendingCulturalEvent(

        visitState,

        distances,

        session.lastSeen

      )

      if (!pending) {

        session.lastSeen = Math.max(

          session.lastSeen,

          visitState.sequence

        )

        return

      }

      const { event, poi } = pending

      const currentDirection =
        getCulturalAudioDirection(

          poi,

          position,

          accuracy,

          heading

        )

      // Consume each visit event once.

      session.lastSeen = event.sequence

      const active = {

        sequence: event.sequence,

        poiId: poi.id

      }

      session.active = active

      setActivePoiId(poi.id)

      setStatus('loading')

      setError('')

      setMessage(poi.name)

      engine.play(

        poi.audioFile,

        currentDirection?.relativeAngle ?? 0,

        () => {

          if (session.active !== active) {
            return
          }

          session.active = null

          setActivePoiId(null)

          setStatus('finished')

          setMessage(
            `${poi.name} anlatımı tamamlandı.`
          )

        }

      ).then(started => {

        if (session.active !== active) {
          return
        }

        if (started) {

          setStatus('playing')

        } else {

          session.active = null

          setActivePoiId(null)

          setStatus('ready')

        }

      }).catch(error => {

        if (session.active !== active) {
          return
        }

        session.active = null

        setActivePoiId(null)

        setError(error.message)

        setStatus('error')

      })

    }, 0)

    return () => clearTimeout(timer)

  }, [

    enabled,

    visitState,

    distances,

    position,

    accuracy,

    heading,

    status

  ])

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <section className="cultural-poi-card">

      <button

        type="button"

        className="voice-test-button"

        aria-pressed={enabled}

        disabled={status === 'unlocking'}

        onClick={toggleAudioGuide}

      >

        {enabled
          ? <Square size={17} />
          : <Headphones size={18} />}

        {status === 'unlocking'

          ? 'Ses motoru hazırlanıyor...'

          : enabled

            ? 'Kültür Rehberini Durdur'

            : 'Kültür Rehberini Etkinleştir'}

      </button>

      {enabled && (

        <>

          <div

            className="cultural-location-status"

            style={{ marginTop: 12 }}

            role="status"

          >

            <Headphones size={18} />

            <span>

              {status === 'playing'

                ? 'HRTF aktif - Otomatik anlatım'

                : status === 'loading'

                  ? 'Anlatım yükleniyor...'

                  : status === 'error'

                    ? 'Ses oynatma hatası'

                    : 'Otomatik ses rehberi aktif'}

            </span>

          </div>

          <p style={{

            fontSize: 12,

            lineHeight: 1.6,

            color: '#194b36'

          }}>

            {message}

          </p>

          <div className="cultural-location-status">

            <Info size={17} />

            <span>

              {sensor.active

                ? sensor.reading

                  ? 'Cihaz pusulası aktif. Yön yaklaşık olarak sensörden okunuyor.'

                  : 'Geçerli pusula verisi bekleniyor. Telefonu yatay tut.'

                : 'Bakış yönü manuel olarak belirleniyor.'}

            </span>

          </div>

          <button

            type="button"

            className="voice-test-button"

            disabled={sensor.requesting}

            aria-pressed={sensor.active}

            onClick={
              sensor.active
                ? sensor.stop
                : sensor.start
            }

            style={{ marginBottom: 12 }}

          >

            <Compass size={18} />

            {sensor.requesting

              ? 'Sensör izni bekleniyor...'

              : sensor.active

                ? 'Manuel Yöne Dön'

                : 'Cihaz Pusulasını Kullan'}

          </button>

          {sensor.error && (

            <p role="alert" style={{
              color: '#b91c1c',
              fontSize: 12
            }}>

              {sensor.error}

            </p>

          )}

          {sensor.active && sensor.reading && (

            <div className="cultural-location-status">

              <Compass size={18} />

              <div>

                <strong>

                  Sensör yönü:
                  {' '}
                  {Math.round(sensor.reading.heading) % 360}°

                </strong>

                <div>

                  {sensor.reading.source === 'webkit-compass'

                    ? 'WebKit pusulası'

                    : 'Mutlak cihaz yönü'}

                </div>

                <div>

                  {sensor.reading.accuracy === null

                    ? 'Pusula doğruluğu bilinmiyor'

                    : `Bildirilen doğruluk: ${sensor.reading.accuracy.toFixed(1)}°`}

                </div>

              </div>

            </div>

          )}

          <label style={{

            display: 'block',

            fontSize: 12,

            margin: '12px 0'

          }}>

            <Compass size={16} />

            {' Bakış yönü: '}

            <strong>

              {heading === null

                ? 'Yön verisi bekleniyor'

                : `${Math.round(heading) % 360}° - ${getCompassDirection(heading)}`}


            </strong>

            <input

              type="range"

              min="0"

              max="359"

              step="1"

              value={manualHeading} disabled={sensor.active}

              onChange={event =>

                setManualHeading(Number(event.target.value))

              }

              style={{ width: '100%' }}

            />

          </label>

          <div style={{

            display: 'grid',

            gridTemplateColumns: 'repeat(4, 1fr)',

            gap: 5,

            marginBottom: 12

          }}>

            {[

              [0, 'Kuzey'],

              [90, 'Doğu'],

              [180, 'Güney'],

              [270, 'Batı']

            ].map(([value, label]) => (

              <button

                key={value}

                type="button"

                aria-pressed={heading === value} disabled={sensor.active}

                onClick={() => setManualHeading(value)}

                style={{

                  padding: '8px 3px',

                  border: '1px solid #d4e3da',

                  borderRadius: 6,

                  cursor: 'pointer',

                  fontSize: 11,

                  background: heading === value

                    ? '#194b36'

                    : '#ffffff',

                  color: heading === value

                    ? '#ffffff'

                    : '#194b36'

                }}

              >

                {label}

              </button>

            ))}

          </div>

          {activePoiId && (

            <div className="cultural-location-status">

              <Compass size={20} />

              <div>

                {direction ? (

                  <>

                    <strong>

                      POI yönü: {

                        Math.round(direction.bearing) % 360

                      }°

                    </strong>

                    <div>

                      HRTF açısı: {

                        Math.round(direction.relativeAngle) % 360

                      }°

                    </div>

                    <div>

                      Ses yönü: {direction.audioDirection}

                    </div>

                  </>

                ) : (

                  <span>

                    Coğrafi yön belirsiz.
                    Anlatım önden oynatılıyor.

                  </span>

                )}

              </div>

            </div>

          )}

          <label style={{

            display: 'block',

            fontSize: 12

          }}>

            <Volume2 size={16} />

            {' Ses seviyesi: '}

            {Math.round(volume * 100)}%

            <input

              type="range"

              min="0"

              max="1"

              step="0.05"

              value={volume}

              onChange={event =>

                changeVolume(Number(event.target.value))

              }

              style={{ width: '100%' }}

            />

          </label>

        </>

      )}

      {error && (

        <p

          role="alert"

          style={{

            color: '#b91c1c',

            fontSize: 12

          }}

        >

          {error}

        </p>

      )}

    </section>

  )

}