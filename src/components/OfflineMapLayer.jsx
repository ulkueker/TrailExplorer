
import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { loadRegionMap } from '../utils/offlineMapStorage'

// ==========================================
// TRAILEXPLORER - OFFLINE VECTOR MAP
// ==========================================



const VECTOR_NAME =
  'Gelidonya Vektör Haritası'

const VECTOR_PANE =
  'offline-vector-pane'

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'

// ==========================================
// MAP LAYER STYLES
// ==========================================

function getFeatureStyle(feature) {

  const properties = feature.properties ?? {}

  const tags = properties.tags ?? {}

  switch (properties.layer) {

    case 'roads':

      return {

        color: '#98713d',

        weight: 3,

        opacity: 0.95,

        dashArray: [
          'path',
          'footway'
        ].includes(tags.highway)
          ? '6 5'
          : undefined

      }

    case 'coastline':

      return {

        color: '#3285a8',
        weight: 2.5,
        opacity: 0.9

      }

    case 'buildings':

      return {

        color: '#9c8b7c',
        weight: 1,
        fillColor: '#c8b6a6',
        fillOpacity: 0.85

      }

    case 'landcover':

      return {

        color: '#87a77c',
        weight: 1,
        fillColor: '#b8d5a9',
        fillOpacity: 0.65

      }

    case 'water':

      return {

        color: '#459cc0',
        weight: 1.5,
        fillColor: '#9dd5e8',
        fillOpacity: 0.8

      }

    case 'poi':

      return {

        color: '#ffffff',
        weight: 1.5,
        fillColor: getPOIColor(tags),
        fillOpacity: 1

      }

    default:

      return {

        color: '#94a3b8',
        weight: 1.5,
        fillOpacity: 0.25

      }

  }

}

// ==========================================
// POI COLORS AND LABELS
// ==========================================

function getPOIColor(tags) {

  if (tags.man_made === 'lighthouse') {
    return '#dc2626'
  }

  if (tags.historic) {
    return '#9333ea'
  }

  if (tags.amenity === 'drinking_water') {
    return '#0284c7'
  }

  if (tags.tourism) {
    return '#d97706'
  }

  return '#166534'

}

function getFeatureLabel(properties) {

  const tags = properties.tags ?? {}

  if (properties.name) {
    return properties.name
  }

  if (tags.man_made === 'lighthouse') {
    return 'Deniz Feneri'
  }

  if (tags.historic) {
    return 'Tarihî Nokta'
  }

  if (tags.amenity === 'drinking_water') {
    return 'Su Kaynağı'
  }

  if (tags.amenity === 'shelter') {
    return 'Barınak'
  }

  if (tags.highway === 'path') {
    return 'Yürüyüş Patikası'
  }

  if (tags.highway === 'track') {
    return 'Arazi Yolu'
  }

  if (tags.tourism) {
    return 'Turistik Nokta'
  }

  const labels = {

    roads: 'Yol',

    coastline: 'Kıyı Çizgisi',

    buildings: 'Yapı',

    landcover: 'Arazi Örtüsü',

    water: 'Su Alanı',

    poi: 'İlgi Noktası'

  }

  return labels[properties.layer]
    ?? 'Coğrafi Nesne'

}

// ==========================================
// SAFE FEATURE POPUPS
// ==========================================

function bindFeaturePopup(feature, layer) {

  const properties = feature.properties ?? {}

  const tags = properties.tags ?? {}

  const container =
    document.createElement('div')

  container.className =
    'offline-feature-popup'

  const title =
    document.createElement('strong')

  title.textContent =
    getFeatureLabel(properties)

  container.appendChild(title)

  const information = [

    ['Tür', tags.highway],

    ['Turizm', tags.tourism],

    ['Tarihî özellik', tags.historic],

    ['Zemin', tags.surface],

    ['Yaya erişimi', tags.foot],

    ['Erişim', tags.access],

    ['Açıklama', tags.description]

  ]

  for (const [label, value] of information) {

    if (!value) continue

    const row =
      document.createElement('p')

    row.textContent =
      `${label}: ${value}`

    container.appendChild(row)

  }

  if (tags.amenity === 'drinking_water') {

    const warning =
      document.createElement('p')

    warning.textContent =
      'Su bulunabilirliği ve içilebilirliği doğrulanmamıştır.'

    container.appendChild(warning)

  }

  const source =
    document.createElement('small')

  source.textContent =
    `OpenStreetMap · ${feature.id ?? ''}`

  container.appendChild(source)

  layer.bindPopup(container)

}

// ==========================================
// GEOJSON DRAWING ORDER
// ==========================================

function getDrawingPriority(feature) {

  const priorities = {

    landcover: 1,

    water: 2,

    buildings: 3,

    coastline: 4,

    roads: 5,

    poi: 6

  }

  return priorities[
    feature.properties?.layer
  ] ?? 0

}

// ==========================================
// OFFLINE MAP COMPONENT
// ==========================================

function OfflineMapLayer() {

  const map = useMap()

  useEffect(() => {

    let active = true

    let vectorLayer = null

    let regionBounds = null

    let vectorLoadError = ''

    let showRegionRequested = false

    const controller =
      new AbortController()

    // Keep vector layers below GPS and
    // application route overlays.

    if (!map.getPane(VECTOR_PANE)) {

      map.createPane(VECTOR_PANE)

    }

    map.getPane(VECTOR_PANE)
      .style.zIndex = '350'

    // Existing online basemap.

    const onlineLayer = L.tileLayer(

      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',

      {
        attribution: ATTRIBUTION,
        maxZoom: 19
      }

    ).addTo(map)

    // Base layer selection control.

    const layersControl = L.control.layers(

      {
        OpenStreetMap: onlineLayer
      },

      {},

      {
        position: 'topright'
      }

    ).addTo(map)

    // Loading and error information.

    const statusControl = L.control({

      position: 'topright'

    })

    const statusElement =
      L.DomUtil.create(
        'div',
        'offline-map-status'
      )

    statusElement.textContent =
      'Vektör harita yükleniyor...'

    statusControl.onAdd = () =>
      statusElement

    statusControl.addTo(map)

    // MAP SCALE

    const scaleControl = L.control.scale({
      position: 'bottomleft',
      metric: true,
      imperial: false,
      maxWidth: 130
    }).addTo(map)

    // VECTOR MAP LEGEND

    const legendControl = L.control({
      position: 'bottomright'
    })

    legendControl.onAdd = () => {

      const container = L.DomUtil.create(
        'div',
        'offline-map-legend'
      )

      const details =
        document.createElement('details')

      const summary =
        document.createElement('summary')

      summary.textContent = 'Harita Lejantı'

      details.appendChild(summary)

      const items = [

        ['#98713d', 'Yollar ve patikalar'],

        ['#3285a8', 'Kıyı çizgileri'],

        ['#c8b6a6', 'Binalar'],

        ['#87a77c', 'Arazi örtüsü'],

        ['#459cc0', 'Su alanları'],

        ['#0284c7', 'Su kaynakları'],

        ['#9333ea', 'Tarihî noktalar'],

        ['#d97706', 'Turistik noktalar'],

        ['#dc2626', 'Deniz feneri'],

        ['#166534', 'Diğer ilgi noktaları']

      ]

      for (const [color, label] of items) {

        const row = document.createElement('div')

        row.className = 'offline-legend-row'

        const swatch =
          document.createElement('span')

        swatch.className =
          'offline-legend-swatch'

        swatch.style.backgroundColor = color

        const text =
          document.createElement('span')

        text.textContent = label

        row.appendChild(swatch)

        row.appendChild(text)

        details.appendChild(row)

      }

      container.appendChild(details)

      L.DomEvent.disableClickPropagation(
        container
      )

      L.DomEvent.disableScrollPropagation(
        container
      )

      return container

    }

    legendControl.addTo(map)

    // Handle manual basemap changes.

    function handleBaseLayerChange(event) {

      const isVector =
        event.layer === vectorLayer

      map.getContainer().classList.toggle(
        'offline-vector-active',
        isVector
      )

      if (isVector && regionBounds) {

        map.fitBounds(regionBounds, {

          padding: [35, 35],

          maxZoom: 16,

          animate: true

        })

      }

    }

    // ======================================
    // NETWORK CONNECTION STATUS
    // ======================================

    function updateConnectionStatus() {

      const isOnline = navigator.onLine

      const isVectorActive =
        vectorLayer &&
        map.hasLayer(vectorLayer)

      statusElement.classList.toggle(
        'offline-status-disconnected',
        !isOnline
      )

      if (vectorLoadError) {

        statusElement.textContent =
          `Vektör harita yüklenemedi: ${vectorLoadError}`

        return

      }

      if (!vectorLayer) {

        statusElement.textContent = isOnline

          ? 'Vektör harita yükleniyor...'

          : 'Bağlantı yok. Harita kontrol ediliyor...'

        return

      }

      if (!isOnline) {

        statusElement.textContent = isVectorActive

          ? 'Çevrimdışı · Vektör harita aktif'

          : 'Çevrimdışı · Ağ bağlantısı yok'

        return

      }

      statusElement.textContent = isVectorActive

        ? 'Çevrimiçi · Vektör harita aktif'

        : 'Çevrimiçi · OpenStreetMap'

    }

    function handleConnectionChange() {

      if (
        !navigator.onLine &&
        vectorLayer &&
        !map.hasLayer(vectorLayer)
      ) {

        map.removeLayer(onlineLayer)

        map.addLayer(vectorLayer)

      }

      updateConnectionStatus()

    }

    map.on(
      'baselayerchange',
      handleBaseLayerChange
    )

    map.on(
      'baselayerchange',
      updateConnectionStatus
    )

    window.addEventListener(
      'online',
      handleConnectionChange
    )

    window.addEventListener(
      'offline',
      handleConnectionChange
    )

    function showOfflineRegion() {

      if (!vectorLayer || !regionBounds) {

        showRegionRequested = true

        return

      }

      showRegionRequested = false

      if (!map.hasLayer(vectorLayer)) {

        map.removeLayer(onlineLayer)

        map.addLayer(vectorLayer)

      } else {

        map.fitBounds(regionBounds, {
          padding: [35, 35],
          maxZoom: 16,
          animate: true
        })

      }

      updateConnectionStatus()

    }

    window.addEventListener(
      'trailexplorer:show-offline-region',
      showOfflineRegion
    )

    handleConnectionChange()

    // ======================================
    // LOAD LOCAL GEOJSON
    // ======================================

    async function loadVectorMap() {

      try {

        const { data, source } =
          await loadRegionMap({
            signal: controller.signal
          })

        console.info(
          'TrailExplorer map source:',
          source
        )

        if (!active) return

        if (

          data.type !== 'FeatureCollection' ||

          data.metadata?.regionId !==
            'gelidonya' ||

          !Array.isArray(data.features) ||

          data.features.length === 0

        ) {

          throw new Error(
            'Geçersiz GeoJSON verisi.'
          )

        }

        const bounds =
          data.metadata.requestedBounds

        if (

          !bounds ||

          ![
            bounds.south,
            bounds.west,
            bounds.north,
            bounds.east
          ].every(Number.isFinite) ||

          bounds.south >= bounds.north ||

          bounds.west >= bounds.east

        ) {

          throw new Error(
            'Bölge sınırları geçersiz.'
          )

        }

        regionBounds = L.latLngBounds(

          [bounds.south, bounds.west],

          [bounds.north, bounds.east]

        )

        const sortedData = {

          ...data,

          features: [...data.features].sort(

            (a, b) =>

              getDrawingPriority(a) -
              getDrawingPriority(b)

          )

        }

        // Create vector map.

        const geoJsonLayer = L.geoJSON(

          sortedData,

          {

            pane: VECTOR_PANE,

            attribution: ATTRIBUTION,

            style: getFeatureStyle,

            pointToLayer: (feature, latlng) => {

              const tags =
                feature.properties?.tags ?? {}

              return L.circleMarker(

                latlng,

                {

                  pane: VECTOR_PANE,

                  radius:
                    tags.man_made === 'lighthouse'
                      ? 8
                      : 5,

                  color: '#ffffff',

                  weight: 1.5,

                  fillColor: getPOIColor(tags),

                  fillOpacity: 1

                }

              )

            },

            onEachFeature: bindFeaturePopup

          }

        )

        // Display the requested region boundary.

        const boundaryLayer = L.rectangle(

          regionBounds,

          {

            pane: VECTOR_PANE,

            color: '#64748b',

            weight: 1.5,

            dashArray: '7 7',

            fill: false,

            interactive: false

          }

        )

        vectorLayer = L.layerGroup([

          geoJsonLayer,

          boundaryLayer

        ])

        layersControl.addBaseLayer(

          vectorLayer,

          VECTOR_NAME

        )

        vectorLoadError = ''

        handleConnectionChange()

        if (showRegionRequested) {

          showOfflineRegion()

        }

        console.info(

          'TrailExplorer vector map loaded:',

          data.features.length,

          'features'

        )

      } catch (error) {

        if (
          !active ||
          error.name === 'AbortError'
        ) {
          return
        }

        vectorLoadError =
          error.message ||
          'Harita verisi okunamadı.'

        updateConnectionStatus()

        console.error(

          'Offline map loading error:',

          error

        )

      }

    }

    loadVectorMap()

    // ======================================
    // CLEANUP
    // ======================================

    return () => {

      active = false

      controller.abort()

      window.removeEventListener(
        'trailexplorer:show-offline-region',
        showOfflineRegion
      )

      window.removeEventListener(
        'online',
        handleConnectionChange
      )

      window.removeEventListener(
        'offline',
        handleConnectionChange
      )

      map.off(
        'baselayerchange',
        updateConnectionStatus
      )

      map.off(
        'baselayerchange',
        handleBaseLayerChange
      )

      map.getContainer().classList.remove(
        'offline-vector-active'
      )

      layersControl.remove()

      statusControl.remove()

      scaleControl.remove()

      legendControl.remove()

      if (vectorLayer) {
        vectorLayer.remove()
      }

      onlineLayer.remove()

    }

  }, [map])

  return null

}

export default OfflineMapLayer
