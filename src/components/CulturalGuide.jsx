import OfflineAudioManager from './OfflineAudioManager.jsx'
import AutomaticCulturalAudio from './AutomaticCulturalAudio.jsx'
import {
  calculateGeographicBearing,
  getCompassDirection
} from '../utils/spatialAudioUtils.js'

import SpatialAudioTest from './SpatialAudioTest.jsx'
import { useState, useEffect, useMemo } from 'react'

import {

  Headphones,

  MapPin,

  ChevronDown,

  Compass,

  Info

} from 'lucide-react'

import { culturalPois } from '../data/culturalPois.js'

import {

  POI_COLORS,

  calculatePoiDistances,

  formatPoiDistance,

  createPoiVisitState,

  advancePoiVisits

} from '../utils/culturalPoiUtils.js'

export default function CulturalGuide({

  position,

  accuracy,

  simulated = false

}) {

  const [guideEnabled, setGuideEnabled] =
    useState(false)

  const [visitState, setVisitState] =
    useState(createPoiVisitState)

  const distances = useMemo(

    () => calculatePoiDistances(

      culturalPois,

      position,

      accuracy

    ),

    [position, accuracy]

  )

  useEffect(() => {

    if (!guideEnabled) return

    const timer = setTimeout(() => {

      setVisitState(previous =>

        advancePoiVisits(previous, distances)

      )

    }, 0)

    return () => clearTimeout(timer)

  }, [guideEnabled, distances])

  function toggleGuide() {

    setVisitState(createPoiVisitState())

    setGuideEnabled(previous => !previous)

  }

  const hasLocation =
    distances.length > 0

  const nearest =
    distances[0] ?? null

  const items = hasLocation

    ? distances

    : culturalPois

  return (

    <details className="cultural-guide">

      <summary className="cultural-guide-header">

        <Headphones size={22} />

        <div>

          <strong>Kültür Rehberi</strong>

          <small>

            {nearest

              ? `En yakın nokta: ${formatPoiDistance(
                  nearest.distanceMeters
                )}`

              : `${culturalPois.length} keşif noktası`}

          </small>

        </div>

        <ChevronDown

          size={19}

          className="cultural-chevron"

        />

      </summary>

      <div className="cultural-guide-content">

        <OfflineAudioManager />

        {!guideEnabled && <SpatialAudioTest />}

        <div className="cultural-guide-description">

          <Info size={17} />

          <span>

            Gelidonya bölgesindeki doğal ve
            kültürel noktaları keşfet.

          </span>

        </div>

        <AutomaticCulturalAudio

          enabled={guideEnabled}

          onToggle={toggleGuide}

          visitState={visitState}

          distances={distances}

          position={position}

          accuracy={accuracy}

        />

        {guideEnabled && (

          <div className="cultural-location-status">

            <Info size={17} />

            <span>

              Otomatik yakınlık takibi aktif.

              {' '}

              Tetikleme sayısı: {visitState.sequence}

            </span>

          </div>

        )}

        {guideEnabled && visitState.events.length > 0 && (

          <div

            className="cultural-poi-card cultural-poi-near"

            role="status"

          >

            <strong>Son algılanan kültürel nokta</strong>

            <p>{visitState.events[0].name}</p>

            <p>

              Algılama mesafesi:

              {' '}

              {formatPoiDistance(
                visitState.events[0].distanceMeters
              )}

            </p>

            <small>

              Yakınlık algılandı. Oynatma durumunu ses panelinden takip edebilirsin.

            </small>

          </div>

        )}

        <div className="cultural-location-status">

          <Compass size={17} />

          <span>

            {hasLocation

              ? `${
                  simulated
                    ? 'Simülasyon konumu'
                    : 'GPS konumu'
                } · ±${Math.round(accuracy)} m`

              : 'Mesafe hesabı için güvenilir GPS takibi başlat.'}

          </span>

        </div>

        {nearest && position && (() => {

          const bearing = calculateGeographicBearing(

            [
              position.latitude,
              position.longitude
            ],

            nearest.coordinates

          )

          const reliableDirection =

            bearing !== null &&

            nearest.distanceMeters > accuracy

          return (

            <div className="cultural-location-status">

              <Compass size={20} />

              <div>

                <strong>
                  En yakın kültürel noktanın yönü
                </strong>

                <div style={{ marginTop: 5 }}>

                  {nearest.name}

                </div>

                <div style={{ marginTop: 5 }}>

                  {reliableDirection

                    ? `${
                        getCompassDirection(bearing)
                      } · ${
                        Math.round(bearing) % 360
                      }°`

                    : 'Yön belirlemek için mesafe yetersiz.'}

                </div>

              </div>

            </div>

          )

        })()}

        {items.map(poi => {

          const color =

            POI_COLORS[poi.category] ||

            '#194b36'

          return (

            <article

              key={poi.id}

              className={`cultural-poi-card ${
                poi.insideTrigger
                  ? 'cultural-poi-near'
                  : ''
              }`}

            >

              <div className="cultural-poi-title">

                <div

                  className="cultural-poi-icon"

                  style={{ color }}

                >

                  <MapPin size={22} />

                </div>

                <div className="cultural-poi-name">

                  <strong>{poi.name}</strong>

                  <small style={{ color }}>

                    {poi.categoryLabel}

                  </small>

                </div>

              </div>

              <div className="cultural-poi-distance">

                <span>

                  Uzaklık:

                  {' '}

                  <strong>

                    {formatPoiDistance(
                      poi.distanceMeters
                    )}

                  </strong>

                </span>

                <span>

                  Alan: {poi.triggerRadius} m

                </span>

              </div>

              {poi.insideTrigger && (

                <div className="cultural-nearby-status">

                  <MapPin size={14} />

                  Yakınlık alanındasın

                </div>

              )}

              <details className="cultural-narration">

                <summary>

                  Nokta hakkında bilgi

                </summary>

                <p>{poi.narration}</p>

              </details>

              <div className="cultural-audio-status">

                <Headphones size={14} />

                {poi.audioReady

                  ? 'Ses dosyası hazır'

                  : 'Sesli anlatım henüz etkin değil'}

              </div>

            </article>

          )

        })}

        <p className="cultural-guide-footer">

          Konum verileri: © OpenStreetMap contributors.

          Mesafeler kuş uçuşu hesaplanır.

        </p>

      </div>

    </details>

  )

}