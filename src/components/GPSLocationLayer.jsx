import {
  useEffect,
  useRef,
  useState
} from 'react'

import { createPortal } from 'react-dom'

import {
  Circle,
  CircleMarker,
  Popup,
  useMap
} from 'react-leaflet'

import {
  LocateFixed,
  Satellite,
  LoaderCircle
} from 'lucide-react'

import L from 'leaflet'

import {
  normalizeCoordinate
} from '../utils/routeUtils.js'

const MAX_ACCURACY = 30
const LOCATION_TIMEOUT = 20000

// ==========================================
// CENTER MAP ON LOCATION
// ==========================================

function focusLocation(map, position) {

  const center = [
    position.latitude,
    position.longitude
  ]

  if (position.accuracy > MAX_ACCURACY) {

    const bounds = L.latLng(center).toBounds(
      Math.max(position.accuracy, 30) * 2
    )

    map.fitBounds(bounds, {
      padding: [45, 45],
      maxZoom: 16,
      animate: false
    })

  } else {

    map.setView(
      center,
      Math.max(map.getZoom(), 16),
      { animate: false }
    )

  }

}

// ==========================================
// GPS LOCATION COMPONENT
// ==========================================

export default function GPSLocationLayer({

  recording = false,

  livePosition = null,

  gpsError = null

}) {

  const map = useMap()

  const [manualPosition, setManualPosition] =
    useState(null)

  const [pending, setPending] =
    useState(false)

  const [error, setError] =
    useState('')

  const [container] = useState(() =>

    L.DomUtil.create(
      'div',
      'gps-location-control'
    )

  )

  const requestRef = useRef(0)

  const centeredRef = useRef(false)

  const position = recording
    ? livePosition
    : manualPosition

  const approximate =
    Boolean(position) &&
    position.accuracy > MAX_ACCURACY

  // ========================================
  // LEAFLET CONTROL
  // ========================================

  useEffect(() => {

    const control = L.control({
      position: 'topleft'
    })

    control.onAdd = () => container

    L.DomEvent.disableClickPropagation(
      container
    )

    L.DomEvent.disableScrollPropagation(
      container
    )

    control.addTo(map)

    return () => {

      control.remove()

      requestRef.current += 1

    }

  }, [map, container])

  // ========================================
  // FOCUS FIRST LIVE POSITION
  // ========================================

  useEffect(() => {

    if (
      !recording ||
      !livePosition ||
      centeredRef.current
    ) return

    centeredRef.current = true

    // Precise GPS is already followed by
    // GPSMapController in App.jsx.

    if (livePosition.accuracy > MAX_ACCURACY) {

      focusLocation(map, livePosition)

    }

  }, [map, recording, livePosition])

  // ========================================
  // EXPIRE ONE-TIME LOCATION
  // ========================================

  useEffect(() => {

    if (!manualPosition) return

    const timeout = setTimeout(() => {

      setManualPosition(previous =>
        previous === manualPosition
          ? null
          : previous
      )

    }, Math.max(
      0,
      manualPosition.timestamp +
      LOCATION_TIMEOUT -
      Date.now()
    ))

    return () => clearTimeout(timeout)

  }, [manualPosition])

  // ========================================
  // FIND CURRENT LOCATION
  // ========================================

  function locate() {

    setError('')

    if (recording) {

      if (livePosition) {

        focusLocation(map, livePosition)

      } else {

        setError(
          'Güncel GPS konumu bekleniyor.'
        )

      }

      return

    }

    if (pending) return

    if (!navigator.geolocation) {

      setError(
        'Tarayıcı konum servisini desteklemiyor.'
      )

      return

    }

    if (!window.isSecureContext) {

      setError(
        'Konum servisi için HTTPS veya localhost gereklidir.'
      )

      return

    }

    const requestId = ++requestRef.current

    setPending(true)

    setManualPosition(null)

    navigator.geolocation.getCurrentPosition(

      result => {

        if (
          requestRef.current !== requestId
        ) return

        setPending(false)

        const coordinate = normalizeCoordinate(
          result.coords
        )

        const accuracy = result.coords.accuracy

        if (
          !coordinate ||
          !Number.isFinite(accuracy) ||
          accuracy < 0 ||
          !Number.isFinite(result.timestamp) ||
          result.timestamp > Date.now() ||
          Date.now() - result.timestamp >= LOCATION_TIMEOUT
        ) {

          setError(
            'Güncel ve geçerli konum alınamadı.'
          )

          return

        }

        const fix = {

          ...coordinate,

          accuracy,

          timestamp: result.timestamp

        }

        setManualPosition(fix)

        focusLocation(map, fix)

      },

      gpsError => {

        if (
          requestRef.current !== requestId
        ) return

        setPending(false)

        const messages = {

          1: 'Konum erişim izni reddedildi.',

          2: 'Konum bilgisi alınamıyor.',

          3: 'Konum isteği zaman aşımına uğradı.'

        }

        setError(
          messages[gpsError.code] ||
          'Konum alınamadı.'
        )

      },

      {

        enableHighAccuracy: true,

        maximumAge: 0,

        timeout: LOCATION_TIMEOUT

      }

    )

  }

  // ========================================
  // GPS STATUS
  // ========================================

  const statusText = position

    ? `${approximate
        ? 'Yaklaşık konum'
        : 'GPS konumu'} · ±${Math.round(position.accuracy)} m`

    : recording

      ? gpsError || 'GPS bekleniyor...'

      : ''

  const markerColor = approximate
    ? '#d97706'
    : '#2563eb'

  const center = position

    ? [
        position.latitude,
        position.longitude
      ]

    : null

  // ========================================
  // RENDER MAP CONTROL AND GPS MARKERS
  // ========================================

  return (

    <>

      {createPortal(

        <div className="gps-location-box">

          <button
            type="button"
            className="gps-locate-button"
            onClick={locate}
            disabled={pending}
          >

            {pending

              ? <LoaderCircle size={18}
                  className="gps-location-spin" />

              : <LocateFixed size={18} />}

            {pending
              ? 'Konum aranıyor...'
              : 'Konumumu Bul'}

          </button>

          {statusText && (

            <div

              className={`gps-quality ${
                approximate
                  ? 'gps-quality-approximate'
                  : position
                    ? 'gps-quality-precise'
                    : 'gps-quality-waiting'
              }`}

              role="status"

            >

              <Satellite size={15} />

              <span>{statusText}</span>

            </div>

          )}

          {error && (

            <div
              className="gps-location-error"
              role="alert"
            >
              {error}
            </div>

          )}

        </div>,

        container

      )}

      {center && (

        <>

          <Circle

            center={center}

            radius={position.accuracy}

            interactive={false}

            pathOptions={{

              color: markerColor,

              weight: 1.5,

              dashArray: approximate
                ? '6 5'
                : undefined,

              fillColor: markerColor,

              fillOpacity: 0.14

            }}

          />

          <CircleMarker

            center={center}

            radius={9}

            bubblingMouseEvents={false}

            pathOptions={{

              color: '#ffffff',

              weight: 3,

              fillColor: markerColor,

              fillOpacity: 1

            }}

          >

            <Popup>

              <strong>

                {approximate
                  ? 'Yaklaşık konumun'
                  : 'Mevcut konumun'}

              </strong>

              <p>

                Konum doğruluğu:
                {' '}
                ±{Math.round(position.accuracy)} m

              </p>

              {approximate && (

                <p>
                  Konum belirsizliği yüksek.
                  Yürüyüş kaydı ve yönlendirme
                  için kullanılmaz.
                </p>

              )}

            </Popup>

          </CircleMarker>

        </>

      )}

    </>

  )

}