import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

function MapController({ selectedTrail }) {
  const map = useMap()

  useEffect(() => {
    if (selectedTrail) {
      map.fitBounds(selectedTrail.coordinates, {
        padding: [60, 60],
        maxZoom: 15,
        animate: true,
        duration: 1.5
      })
    }
  }, [selectedTrail, map])

  return null
}

export default MapController