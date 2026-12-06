import {

  Circle,

  CircleMarker,

  Popup

} from 'react-leaflet'

import { culturalPois } from '../data/culturalPois.js'

import { POI_COLORS } from '../utils/culturalPoiUtils.js'

export default function CulturalPoiLayer() {

  return (

    <>

      {culturalPois.map(poi => {

        const color =

          POI_COLORS[poi.category] ||

          '#194b36'

        return (

          <Circle

            key={`poi-radius-${poi.id}`}

            center={poi.coordinates}

            radius={poi.triggerRadius}

            interactive={false}

            pathOptions={{

              color,

              weight: 1.5,

              opacity: 0.7,

              fillColor: color,

              fillOpacity: 0.06,

              dashArray: '5 5'

            }}

          />

        )

      })}

      {culturalPois.map(poi => {

        const color =

          POI_COLORS[poi.category] ||

          '#194b36'

        return (

          <CircleMarker

            key={`cultural-poi-${poi.id}`}

            center={poi.coordinates}

            radius={9}

            bubblingMouseEvents={false}

            pathOptions={{

              color: '#ffffff',

              weight: 2,

              fillColor: color,

              fillOpacity: 1

            }}

          >

            <Popup>

              <div className="cultural-poi-popup">

                <span

                  className="cultural-category"

                  style={{ color }}

                >

                  {poi.categoryLabel}

                </span>

                <strong>{poi.name}</strong>

                <p>{poi.narration}</p>

                <div className="cultural-popup-details">

                  <span>

                    Yaklaşma alanı:
                    {' '}
                    {poi.triggerRadius} m

                  </span>

                  <span>

                    Konum kaynağı: OpenStreetMap

                  </span>

                </div>

                <small>

                  {poi.audioReady

                    ? 'Ses dosyası hazır'

                    : 'Sesli anlatım hazırlanıyor'}

                </small>

              </div>

            </Popup>

          </CircleMarker>

        )

      })}

    </>

  )

}