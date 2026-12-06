import { useMapEvents } from 'react-leaflet'

function MapClickHandler({ enabled, onMapClick }) {
  useMapEvents({
    click(event) {
      if (!enabled) return

      const { lat, lng } = event.latlng

      onMapClick([lat, lng])
    }
  })

  return null
}

export default MapClickHandler