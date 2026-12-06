
import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'

import {
  Mountain,
  Search,
  Heart,
  MapPin,
  Upload,
  Download,
  Info,
  Compass,
  Route,
  Clock,
  Footprints,
  User,
  Users
} from 'lucide-react'

import {
  MapContainer,

  Polyline,
  CircleMarker,

  Popup,
  useMap
} from 'react-leaflet'

import 'leaflet/dist/leaflet.css'
import './App.css'

import { trails as staticTrails } from './data/trails'

import {
  createAnonymousUser,
  getTrails,
  calculateRoute,
  saveTrail,
  getFavorites as fetchUserFavorites,
  addFavorite as addUserFavorite,
  removeFavorite as removeUserFavorite
} from './utils/api'

import MapController from './components/MapController'
import OfflineMapLayer from './components/OfflineMapLayer'
import GPSLocationLayer from './components/GPSLocationLayer'
import useRouteSimulation from './hooks/useRouteSimulation.js'
import OfflineMapManager from './components/OfflineMapManager'
import OfflineTrailManager from './components/OfflineTrailManager'
import CulturalGuide from './components/CulturalGuide'
import CulturalPoiLayer from './components/CulturalPoiLayer'
import MapClickHandler from './components/MapClickHandler'
import RoutePlanner from './components/RoutePlanner'
import ActivityRecorder from './components/ActivityRecorder'
import RouteFollower from './components/RouteFollower'
import GPXImporter from './components/GPXImporter'
import TrailDetails from './components/TrailDetails'
import TrailShare from './components/TrailShare'
import { createTrailShareURL } from './utils/trailDetailUtils'
import { downloadGPX } from './utils/gpxExporter'
import useRouteFollowing from './hooks/useRouteFollowing'
import { calculateRouteDistance, normalizeRoute } from './utils/routeUtils'

import useGPSTracking from './hooks/useGPSTracking'

import {
  buildRoutingGraph,
  calculateOfflineRoute
} from './utils/offlineRouting.js'

import {
  loadDownloadedRegion
} from './utils/offlineMapStorage.js'

import {
  formatDuration
} from './utils/geoUtils'

// ========================================
// GPS HARİTA TAKİBİ
// ========================================

// ==========================================
// SIMULATION TRACK LAYER
// Independent from real GPS records
// ==========================================

const EMPTY_SIMULATION_TRACE = []

function SimulationTrackLayer({ position }) {

  const polylineRef = useRef(null)

  const segmentsRef = useRef([])

  const latitude = position?.latitude

  const longitude = position?.longitude

  useEffect(() => {

    if (

      !Number.isFinite(latitude) ||

      !Number.isFinite(longitude) ||

      Math.abs(latitude) > 90 ||

      Math.abs(longitude) > 180

    ) {

      const segments = segmentsRef.current

      if (segments.at(-1)?.length) {
        segments.push([])
      }

      return

    }

    const point = [
      latitude,
      longitude
    ]

    const segments = segmentsRef.current

    let currentSegment = segments.at(-1)

    if (!currentSegment) {

      currentSegment = []

      segments.push(currentSegment)

    }

    const previous = currentSegment.at(-1)

    if (previous) {

      const distance = calculateRouteDistance(
        [previous, point]
      )

      // Ignore identical positions.

      if (distance < 0.1) {
        return
      }

      // Do not draw artificial connections
      // during simulated GPS jumps.

      if (distance > 50) {

        currentSegment = []

        segments.push(currentSegment)

      }

    }

    currentSegment.push(point)

    const visibleSegments = segments.filter(
      segment => segment.length > 1
    )

    const layer = polylineRef.current

    if (layer) {

      layer.setLatLngs(visibleSegments)

      layer.bringToFront()

    }

  }, [latitude, longitude])

  return (

    <Polyline

      ref={polylineRef}

      positions={EMPTY_SIMULATION_TRACE}

      interactive={false}

      pathOptions={{

        color: '#f97316',

        weight: 6,

        opacity: 1,

        lineCap: 'round',

        lineJoin: 'round'

      }}

    />

  )

}

function GPSMapController({ position, enabled }) {
  const map = useMap()

  useEffect(() => {
    if (!enabled || !position) return

    map.setView(
      [position.latitude, position.longitude],
      Math.max(map.getZoom(), 16),
      { animate: true }
    )
  }, [map, position, enabled])

  return null
}

// ========================================
// VERİ TABANI ROTALARINI BİÇİMLENDİR
// ========================================

function formatDatabaseTrails(trails) {
  return trails.map(trail => ({
    ...trail,

    id: `db-${trail.id}`,
    databaseId: trail.id,

    duration: trail.duration == null
      ? '—'
      : formatDuration(Number(trail.duration) || 0),

    durationSeconds: trail.duration,

    elevationGain: trail.elevation_gain,
    maxElevation: trail.max_elevation,

    coordinates: trail.coordinates || [],
    image: trail.image || null,

    isCommunityTrail: true
  }))
}

// ========================================
// ANA UYGULAMA
// ========================================

function getSampleFavoriteKey(userId) {
  return `trailexplorer_sample_favorites_${userId}`
}

function readSampleFavorites(userId) {
  const saved = localStorage.getItem(
    getSampleFavoriteKey(userId)
  )

  if (saved === null) return []

  const parsed = JSON.parse(saved)

  if (!Array.isArray(parsed)) {
    throw new Error(
      'Örnek rota favorileri okunamadı.'
    )
  }

  return [...new Set(
    parsed.filter(id =>
      staticTrails.some(trail => trail.id === id)
    )
  )]
}

function writeSampleFavorites(userId, ids) {
  localStorage.setItem(
    getSampleFavoriteKey(userId),
    JSON.stringify(ids)
  )
}

function findSharedTrail(searchString, databaseTrails) {
  const params = new URLSearchParams(searchString)

  const trailIds = params.getAll('trail')
  const sampleIds = params.getAll('sample')

  if (!trailIds.length && !sampleIds.length) {
    return null
  }

  if (trailIds.length + sampleIds.length !== 1) {
    throw new Error('Geçersiz rota paylaşım bağlantısı.')
  }

  if (trailIds.length === 1) {
    const rawId = trailIds[0]

    if (!/^[1-9]\d*$/.test(rawId)) {
      throw new Error('Geçersiz rota kimliği.')
    }

    const id = Number(rawId)

    if (!Number.isSafeInteger(id)) {
      throw new Error('Geçersiz rota kimliği.')
    }

    const trail = databaseTrails.find(
      item => item.databaseId === id
    )

    if (!trail) {
      throw new Error('Paylaşılan rota bulunamadı.')
    }

    return trail
  }

  const sampleTrail = staticTrails.find(
    item => String(item.id) === sampleIds[0]
  )

  if (!sampleTrail) {
    throw new Error('Paylaşılan örnek rota bulunamadı.')
  }

  return sampleTrail
}

function getOfflineRoutingError(error) {

  const messages = {

    OFFLINE_MAP_NOT_DOWNLOADED:
      'Önce Çevrimdışı Haritalar bölümünden Gelidonya haritasını indir.',

    OUTSIDE_OFFLINE_REGION:
      'Seçilen noktalar indirilen Gelidonya haritasının sınırları içinde olmalıdır.',

    START_TOO_FAR_FROM_ROAD:
      'Başlangıç noktası yürüyüş yolundan 50 metreden fazla uzakta. Yola daha yakın bir nokta seç.',

    END_TOO_FAR_FROM_ROAD:
      'Bitiş noktası yürüyüş yolundan 50 metreden fazla uzakta. Yola daha yakın bir nokta seç.',

    NO_CONNECTED_ROUTE:
      'Seçilen noktalar arasında indirilen yol ağı üzerinden bağlantı bulunamadı.',

    INVALID_COORDINATES:
      'Geçersiz rota koordinatları.',

    INVALID_REGION_BOUNDS:
      'İndirilen haritanın bölge sınırları geçersiz.',

    SAME_SNAPPED_POINT:
      'Başlangıç ve bitiş noktaları aynı yol noktasına eşlendi. Daha uzak noktalar seç.',

    EMPTY_ROAD_NETWORK:
      'İndirilen haritada kullanılabilir yürüyüş yolu bulunamadı.'

  }

  return messages[error.message] ||
    'Çevrimdışı rota hesaplanamadı. İndirilen haritayı kontrol et.'

}

function App() {

  // ========================================
  // STATE DEĞİŞKENLERİ
  // ========================================

  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('Tümü')
  const [favorites, setFavorites] = useState([])

  const [favoriteReadyUser, setFavoriteReadyUser] =
    useState(null)

  const [favoritePending, setFavoritePending] =
    useState(false)

  const [favoriteError, setFavoriteError] =
    useState('')

  const favoriteBusyRef = useRef(false)
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [onlyCommunity, setOnlyCommunity] = useState(false)
  const [selectedTrail, setSelectedTrail] = useState(null)

  const [gpxMode, setGpxMode] = useState(false)
  const [gpxPreview, setGpxPreview] = useState(null)

  const [detailTrail, setDetailTrail] = useState(null)
  const [shareTrail, setShareTrail] = useState(null)
  const [detailLinkError, setDetailLinkError] = useState('')

  const closeShare = useCallback(() => {
    setShareTrail(null)
  }, [])

  const [user, setUser] = useState(null)
  const [databaseTrails, setDatabaseTrails] = useState([])

  const [offlineTrails, setOfflineTrails] = useState([])
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState('')

  // OFFLINE USER EXPERIENCE

  const [isAppOffline, setIsAppOffline] = useState(
    () => !navigator.onLine
  )

  const [failedTrailImages, setFailedTrailImages] =
    useState(() => new Set())

  useEffect(() => {

    function handleOnline() {

      setIsAppOffline(false)

      // Retry previously unavailable images.

      setFailedTrailImages(new Set())

    }

    function handleOffline() {

      setIsAppOffline(true)

    }

    window.addEventListener(
      'online',
      handleOnline
    )

    window.addEventListener(
      'offline',
      handleOffline
    )

    return () => {

      window.removeEventListener(
        'online',
        handleOnline
      )

      window.removeEventListener(
        'offline',
        handleOffline
      )

    }

  }, [])

  // ========================================
  // ROTA PLANLAMA STATE'LERİ
  // ========================================

  const [planningMode, setPlanningMode] = useState(false)
  const [startPoint, setStartPoint] = useState(null)
  const [endPoint, setEndPoint] = useState(null)
  const [plannedRoute, setPlannedRoute] = useState(null)

  const [plannerWaypoints, setPlannerWaypoints] = useState([])
  const [addingWaypoint, setAddingWaypoint] = useState(false)
  const [plannerMode, setPlannerMode] = useState('automatic')
  const [plannerProfile, setPlannerProfile] = useState('foot-hiking')
  const [plannerPreference, setPlannerPreference] = useState('recommended')
  const [routingLoading, setRoutingLoading] = useState(false)
  const [routingError, setRoutingError] = useState('')

  // ========================================
  // YÜRÜYÜŞ KAYIT STATE'LERİ
  // ========================================

  const [recordingMode, setRecordingMode] = useState(false)
  const [followedTrail, setFollowedTrail] = useState(null)
  const [savingActivity, setSavingActivity] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  const tracking = useGPSTracking()

  const simulation = useRouteSimulation(followedTrail)

  const following = useRouteFollowing({

    trail: followedTrail,

    currentPosition: simulation.active
      ? simulation.position
      : tracking.error
        ? null
        : tracking.currentPosition,

    gpsAccuracy: simulation.active
      ? simulation.position?.accuracy ?? null
      : tracking.accuracy,

    isActive: Boolean(followedTrail) &&
      (simulation.active || tracking.isRecording)

  })
  const activityMode = recordingMode || Boolean(followedTrail)
  const mapTrail = gpxMode
    ? gpxPreview
    : followedTrail ?? (
        planningMode || recordingMode ? null : selectedTrail
      )
  const routeStart = mapTrail?.coordinates?.[0]
  const routeEnd = mapTrail?.coordinates?.at(-1)
  const isLoop = mapTrail?.coordinates?.length > 1 &&
    routeStart[0] === routeEnd[0] && routeStart[1] === routeEnd[1]

  const hasUnsavedActivity =
    tracking.status !== 'idle'

  const navigationLocked =
    loading ||
    Boolean(shareTrail) ||
    gpxMode ||
    routingLoading ||
    savingActivity ||
    Boolean(followedTrail) ||
    hasUnsavedActivity

  // ========================================
  // ANONİM KULLANICI SİSTEMİ
  // ========================================

  // ========================================
  // KALICI FAVORILERI YUKLE
  // ========================================

  const favoriteUserId = user?.id

  const canChangeFavorites =
    Boolean(favoriteUserId) &&
    favoriteReadyUser === favoriteUserId &&
    !favoritePending

  useEffect(() => {

    if (!favoriteUserId) return

    let active = true

    async function loadUserFavorites() {

      try {

        const response = await fetchUserFavorites(
          favoriteUserId
        )

        const communityFavorites =
          response.favorite_ids
            .filter(id =>
              Number.isSafeInteger(id) && id > 0
            )
            .map(id => `db-${id}`)

        const sampleFavorites =
          readSampleFavorites(favoriteUserId)

        const combinedFavorites = [
          ...new Set([
            ...sampleFavorites,
            ...communityFavorites
          ])
        ]

        if (active) {

          setFavorites(combinedFavorites)

          setFavoriteError('')

          setFavoriteReadyUser(favoriteUserId)

        }

      } catch (error) {

        if (active) {

          setFavoriteReadyUser(null)

          setFavoriteError(
            `Favoriler yüklenemedi: ${error.message}. Sayfayı yenileyerek tekrar deneyebilirsin.`
          )

        }

      }

    }

    loadUserFavorites()

    return () => {
      active = false
    }

  }, [favoriteUserId])

  useEffect(() => {
    let active = true

    async function initializeUser() {
      try {
        let savedUser = localStorage.getItem(
          'trailexplorer_user'
        )

        if (!savedUser) {
          const response = await createAnonymousUser()

          savedUser = JSON.stringify(response.user)

          localStorage.setItem(
            'trailexplorer_user',
            savedUser
          )
        }

        if (active) {
          setUser(JSON.parse(savedUser))
        }

      } catch (error) {
        if (active) {
          setApiError(error.message)
        }
      }
    }

    initializeUser()

    return () => {
      active = false
    }

  }, [])

  // ========================================
  // VERİ TABANINDAN ROTALARI GETİR
  // ========================================

  useEffect(() => {
    let active = true

    async function loadTrails() {
      try {
        const response = await getTrails()

        if (active) {
          const updatedTrails = formatDatabaseTrails(
            response.trails
          )

          setDatabaseTrails(updatedTrails)

          try {
            const sharedTrail = findSharedTrail(
              window.location.search,
              updatedTrails
            )

            if (sharedTrail) {
              setSelectedTrail(sharedTrail)
              setDetailTrail(sharedTrail)
              setOnlyFavorites(false)
              setOnlyCommunity(
                Boolean(sharedTrail.isCommunityTrail)
              )
            }

          } catch (error) {
            setDetailLinkError(error.message)
          }
        }

      } catch (error) {
        if (active) {
          setApiError(error.message)
        }

      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadTrails()

    return () => {
      active = false
    }

  }, [])

  // ========================================
  // SAYFA KAPATMA UYARISI
  // ========================================

  useEffect(() => {
    if (!hasUnsavedActivity && !gpxPreview) return

    function handleBeforeUnload(event) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener(
      'beforeunload',
      handleBeforeUnload
    )

    return () => {
      window.removeEventListener(
        'beforeunload',
        handleBeforeUnload
      )
    }

  }, [hasUnsavedActivity, gpxPreview])

  // ========================================
  // BAŞARI MESAJINI TEMİZLE
  // ========================================

  useEffect(() => {
    if (!successMessage) return

    const timeout = setTimeout(() => {
      setSuccessMessage('')
    }, 6000)

    return () => clearTimeout(timeout)

  }, [successMessage])

  // ========================================
  // ROTALARI BİRLEŞTİR VE FİLTRELE
  // ========================================

  const trails = isAppOffline

    ? offlineTrails.map(record => record.trail)

    : [
        ...databaseTrails,
        ...staticTrails
      ]

  const filteredTrails = trails.filter(trail => {
    return (
      `${trail.name} ${trail.location} ${trail.display_name || ''}`
        .toLocaleLowerCase('tr-TR')
        .includes(search.toLocaleLowerCase('tr-TR')) &&

      (
        difficulty === 'Tümü' ||
        trail.difficulty === difficulty
      ) &&

      (
        !onlyFavorites ||
        favorites.includes(trail.id)
      ) &&

      (
        !onlyCommunity ||
        trail.isCommunityTrail
      )
    )
  })


  // ========================================
  // FAVORİ SİSTEMİ
  // ========================================

  async function toggleFavorite(id) {

    if (
      !canChangeFavorites ||
      favoriteBusyRef.current
    ) {
      return
    }

    favoriteBusyRef.current = true

    setFavoritePending(true)

    setFavoriteError('')

    const wasFavorite = favorites.includes(id)

    try {

      // Topluluk rotalari: SQLite

      if (
        typeof id === 'string' &&
        /^db-[1-9]\d*$/.test(id)
      ) {

        const databaseId = Number(
          id.slice(3)
        )

        if (!Number.isSafeInteger(databaseId)) {
          throw new Error(
            'Geçersiz topluluk rota kimliği.'
          )
        }

        const response = wasFavorite

          ? await removeUserFavorite(
              favoriteUserId,
              databaseId
            )

          : await addUserFavorite(
              favoriteUserId,
              databaseId
            )

        if (
          response.is_favorite !== !wasFavorite
        ) {

          throw new Error(
            'Favori işlemi doğrulanamadı.'
          )

        }

      // Ornek rotalar: localStorage

      } else if (
        staticTrails.some(
          trail => trail.id === id
        )
      ) {

        const currentSamples =
          readSampleFavorites(favoriteUserId)

        const updatedSamples = wasFavorite

          ? currentSamples.filter(
              item => item !== id
            )

          : [...new Set([
              ...currentSamples,
              id
            ])]

        writeSampleFavorites(
          favoriteUserId,
          updatedSamples
        )

      } else {

        throw new Error(
          'Geçersiz rota kimliği.'
        )

      }

      // Kalici kayit basarili olduktan sonra
      // React state guncellenir.

      setFavorites(previous => {

        if (wasFavorite) {

          return previous.filter(
            item => item !== id
          )

        }

        return [...new Set([
          ...previous,
          id
        ])]

      })

    } catch (error) {

      setFavoriteError(
        error.message ||
        'Favori işlemi gerçekleştirilemedi.'
      )

    } finally {

      favoriteBusyRef.current = false

      setFavoritePending(false)

    }

  }

  // ========================================
  // ROTA PLANLAMA FONKSİYONLARI
  // ========================================

  function resetPlanner() {
    setStartPoint(null)
    setEndPoint(null)
    setPlannerWaypoints([])
    setAddingWaypoint(false)
    setPlannedRoute(null)
    setRoutingError('')
  }

  function invalidatePlannedRoute() {
    setPlannedRoute(null)
    setRoutingError('')
  }

  function changePlannerOption(setter, value) {
    if (routingLoading) return

    setter(value)
    invalidatePlannedRoute()
  }

  function toggleWaypointSelection() {
    if (
      plannerMode === 'offline' ||
      routingLoading ||
      !startPoint ||
      !endPoint ||
      plannerWaypoints.length >= 20
    ) return

    setAddingWaypoint(previous => !previous)
    setRoutingError('')
  }

  function removePlannerWaypoint(index) {
    if (routingLoading) return

    setPlannerWaypoints(previous =>
      previous.filter((_, itemIndex) => itemIndex !== index)
    )

    invalidatePlannedRoute()
  }

  function openPlanner() {
    if (navigationLocked) return

    clearTrailDetails()

    setRecordingMode(false)
    setSelectedTrail(null)

    resetPlanner()

    if (!navigator.onLine) {

      setPlannerMode('offline')

    }

    setPlanningMode(true)
  }

  function closePlanner() {
    if (routingLoading) return

    setPlanningMode(false)
    resetPlanner()
  }

  function handleMapClick(point) {
    if (!planningMode || routingLoading) return

    if (!startPoint) {
      setStartPoint(point)
      invalidatePlannedRoute()
      return
    }

    if (!endPoint) {
      setEndPoint(point)
      invalidatePlannedRoute()
      return
    }

    if (addingWaypoint && plannerWaypoints.length < 20) {

      setPlannerWaypoints(previous => [
        ...previous,
        point
      ])

      setAddingWaypoint(false)
      invalidatePlannedRoute()
    }
  }

  function selectPlannedRoute(routeId) {

    if (!planningMode || routingLoading) return

    setPlannedRoute(current => {

      if (!current?.routeOptions) return current

      const candidate = current.routeOptions.find(
        route => route.route_id === routeId
      )

      if (!candidate) return current

      if (current.route_id === routeId) {
        return current
      }

      return {

        ...candidate,

        routeOptions: current.routeOptions,

        alternativeStatus:
          current.alternativeStatus

      }

    })

  }

  function handleStartPlannedNavigation() {

    if (
      navigationLocked ||
      !planningMode ||
      !plannedRoute ||
      !['automatic', 'offline'].includes(
        plannedRoute.routing_mode
      )
    ) return

    const normalized = normalizeRoute(
      plannedRoute.coordinates
    )

    if (
      normalized.length < 2 ||
      calculateRouteDistance(normalized) <= 0
    ) return

    const navigationTrail = {

      id: `planned-${Date.now()}`,

      databaseId: null,

      name: plannedRoute.routing_mode === 'offline'
        ? 'Çevrimdışı Yürüyüş Rotası'
        : 'Planlanan Yürüyüş Rotası',

      location: plannedRoute.routing_mode === 'offline'
        ? 'Gelidonya, Kumluca, Antalya'
        : 'Özel güzergâh',

      routing_mode: plannedRoute.routing_mode,

      routing_source: plannedRoute.source,

      distance: plannedRoute.distance,

      durationSeconds: plannedRoute.duration,

      elevationGain:
        plannedRoute.elevation_gain,

      coordinates: normalized.map(point => [

        point.latitude,
        point.longitude

      ]),

      segment_count: 1,

      source_type: 'planned',

      isCommunityTrail: false,

      isPlannedNavigation: true,

      image: null

    }

    openFollower(navigationTrail)

    tracking.startTracking()

  }

  async function handleCalculateRoute() {

    if (
      !startPoint ||
      !endPoint ||
      routingLoading ||
      addingWaypoint
    ) {
      return
    }

    setRoutingError('')
    setPlannedRoute(null)

    const points = [
      startPoint,
      ...plannerWaypoints,
      endPoint
    ]

    const hasDuplicate = points.some((point, index) =>
      index > 0 &&
      point[0] === points[index - 1][0] &&
      point[1] === points[index - 1][1]
    )

    if (hasDuplicate) {
      setRoutingError(
        'Ardışık rota noktaları aynı olamaz.'
      )
      return
    }

    // MANUAL ROUTING

    if (plannerMode === 'manual') {

      const normalized = normalizeRoute(points)

      const distanceMeters =
        calculateRouteDistance(normalized)

      if (
        !Number.isFinite(distanceMeters) ||
        distanceMeters <= 0
      ) {
        setRoutingError(
          'Geçerli bir manuel rota oluşturulamadı.'
        )
        return
      }

      setPlannedRoute({
        coordinates: points,
        distance: Number(
          (distanceMeters / 1000).toFixed(2)
        ),
        duration: null,
        elevation_gain: null,
        elevation_loss: null,
        elevation_profile: [],
        routing_mode: 'manual',
        source: 'manual',
        waypoints: plannerWaypoints,
        waypoint_count: plannerWaypoints.length
      })

      return
    }

    // ======================================
    // OFFLINE ROUTING - LOCAL A* ENGINE
    // ======================================

    if (plannerMode === 'offline') {

      if (plannerWaypoints.length > 0) {

        setRoutingError(
          'Çevrimdışı rotalama henüz ara noktaları desteklemiyor. Mevcut ara noktaları kaldır.'
        )

        return

      }

      setRoutingLoading(true)

      try {

        // Reads exclusively from Cache Storage.

        const { data } =
          await loadDownloadedRegion()

        const graph =
          buildRoutingGraph(data)

        if (graph.nodes.size === 0) {

          throw new Error(
            'EMPTY_ROAD_NETWORK'
          )

        }

        const offlineRoute = calculateOfflineRoute(

          graph,

          startPoint,

          endPoint,

          {

            algorithm: 'astar',

            bounds:
              data.metadata.requestedBounds

          }

        )

        if (

          offlineRoute.distanceMeters <= 0 ||

          offlineRoute.coordinates.length < 2

        ) {

          throw new Error(
            'SAME_SNAPPED_POINT'
          )

        }

        setPlannedRoute({

          ...offlineRoute,

          regionId: data.metadata.regionId,

          regionName:
            'Korsan Koyu – Gelidonya Feneri',

          profile: 'foot-hiking',

          preference: 'shortest',

          waypoints: [],

          waypoint_count: 0,

          graphNodeCount: graph.nodes.size,

          graphEdgeCount:
            graph.stats.directedEdges

        })

        console.table({

          source: 'Cache Storage',

          algorithm: offlineRoute.algorithm,

          distance_km:
            offlineRoute.distance.toFixed(3),

          graph_nodes: graph.nodes.size,

          visited_nodes:
            offlineRoute.visitedNodes,

          search_time_ms:
            offlineRoute.executionTimeMs.toFixed(3),

          start_snap_m:
            offlineRoute.startSnap.distanceMeters.toFixed(2),

          end_snap_m:
            offlineRoute.endSnap.distanceMeters.toFixed(2)

        })

        console.info(
          'OFFLINE ROUTE CALCULATED SUCCESSFULLY'
        )

      } catch (error) {

        console.error(
          'Offline routing:',
          error.message
        )

        setRoutingError(
          getOfflineRoutingError(error)
        )

      } finally {

        setRoutingLoading(false)

      }

      return

    }

    // AUTOMATIC ROUTING

    if (!navigator.onLine) {
      setRoutingError(
        'İnternet bağlantısı bulunamadı. Çevrimdışı rota modunu veya manuel rota modunu kullanabilirsin.'
      )
      return
    }

    setRoutingLoading(true)

    try {

      const response = await calculateRoute(
        startPoint,
        endPoint,
        {
          waypoints: plannerWaypoints,
          profile: plannerProfile,
          preference: plannerPreference
        }
      )

      const routeOptions = Array.isArray(response.routes)
        && response.routes.length > 0
          ? response.routes
          : [response.route].filter(Boolean)

      if (routeOptions.length === 0) {

        throw new Error(
          'Geçerli rota bulunamadı.'
        )

      }

      setPlannedRoute({

        ...routeOptions[0],

        routeOptions,

        alternativeStatus:
          response.alternative_status ?? 'single-route'

      })

    } catch (error) {

      setRoutingError(
        error instanceof TypeError
          ? 'Rota sunucusuna bağlanılamadı. İnternet ve backend bağlantısını kontrol edin.'
          : error.message
      )

    } finally {
      setRoutingLoading(false)
    }
  }

  // ========================================
  // ROTA GÖRÜNTÜLEME
  // ========================================

  function handleSelectTrail(trail) {
    if (navigationLocked) return

    clearTrailDetails()

    closePlanner()

    setRecordingMode(false)
    setSelectedTrail(trail)
  }

  function openFollower(trail) {
    if (navigationLocked) return

    if ((trail.segment_count ?? 1) > 1) {
      return
    }

    const coordinates = normalizeRoute(trail.coordinates)
    if (calculateRouteDistance(coordinates) <= 0) return

    clearTrailDetails()
    closePlanner()
    setRecordingMode(false)
    setSelectedTrail(null)
    setSaveError(null)
    setSuccessMessage('')
    setFollowedTrail({
      ...trail,
      coordinates: coordinates.map(({ latitude, longitude }) => [latitude, longitude])
    })
  }

  function closeFollower() {
    if (hasUnsavedActivity) {
      const confirmed = window.confirm(
        'Kaydedilmemiş yürüyüş verileri silinecek. Devam etmek istiyor musunuz?'
      )
      if (!confirmed) return
      tracking.resetTracking()
    }

    setFollowedTrail(null)
  }

  // ========================================
  // NAVİGASYON FONKSİYONLARI
  // ========================================

  function openDiscovery() {
    if (navigationLocked) return

    clearTrailDetails()

    closePlanner()

    setRecordingMode(false)
    setOnlyFavorites(false)
    setOnlyCommunity(false)
    setSelectedTrail(null)
  }

  function openFavorites() {
    if (navigationLocked) return

    clearTrailDetails()

    closePlanner()

    setRecordingMode(false)
    setOnlyFavorites(true)
    setOnlyCommunity(false)
    setSelectedTrail(null)
  }

  function openCommunity() {
    if (navigationLocked) return

    clearTrailDetails()

    closePlanner()

    setRecordingMode(false)
    setOnlyFavorites(false)
    setOnlyCommunity(true)
    setSelectedTrail(null)
  }

  // ========================================
  // YÜRÜYÜŞ KAYIT FONKSİYONLARI
  // ========================================

  function openRecorder() {
    if (navigationLocked) return

    clearTrailDetails()

    if (recordingMode) return

    closePlanner()

    setSelectedTrail(null)
    setSaveError(null)
    setSuccessMessage('')
    setRecordingMode(true)
  }

  function closeRecorder() {
    if (savingActivity) return
    setFollowedTrail(null)

    setRecordingMode(false)
    setSaveError(null)
  }

  // ========================================
  // YÜRÜYÜŞÜ VERİ TABANINA KAYDET
  // ========================================

  async function handleSaveActivity(activityData) {
    if (savingActivity) return

    if (!user?.id) {
      throw new Error(
        'Kullanıcı bilgisi bulunamadı. Backend bağlantısını kontrol edin.'
      )
    }

    setSavingActivity(true)
    setSaveError(null)

    let savedResponse

    try {
      savedResponse = await saveTrail({
        ...activityData,
        user_id: user.id,
        source_trail_id: followedTrail?.databaseId ?? null
      })

    } catch (error) {
      setSaveError(error.message)
      throw error

    } finally {
      setSavingActivity(false)
    }

    // Kayıt başarıyla tamamlandıktan sonra
    // GPS verilerini temizle

    tracking.resetTracking()

    setFollowedTrail(null)
    setRecordingMode(false)
    setOnlyFavorites(false)
    setOnlyCommunity(true)
    setSearch('')
    setDifficulty('Tümü')

    setSuccessMessage(
      'Yürüyüşün başarıyla kaydedildi ve yayınlandı!'
    )

    // Güncel rotaları veri tabanından getir

    try {
      const response = await getTrails()

      const updatedTrails = formatDatabaseTrails(
        response.trails
      )

      setDatabaseTrails(updatedTrails)

      const savedActivity = updatedTrails.find(
        trail =>
          trail.databaseId === savedResponse.trail_id
      )

      if (savedActivity) {
        setSelectedTrail(savedActivity)
      }

      setApiError('')

    } catch (error) {
      setApiError(
        'Yürüyüş kaydedildi ancak rota listesi yenilenemedi: ' +
        error.message
      )
    }
  }

  // ========================================
  // GPX IMPORT AND EXPORT
  // ========================================

  // ========================================
  // TRAIL DETAILS AND SHARING
  // ========================================

  function clearTrailDetails() {
    setDetailTrail(null)
    setDetailLinkError('')

    const url = new URL(window.location.href)

    if (
      url.searchParams.has('trail') ||
      url.searchParams.has('sample')
    ) {
      url.searchParams.delete('trail')
      url.searchParams.delete('sample')

      window.history.replaceState(
        window.history.state,
        '',
        url.toString()
      )
    }
  }

  function openTrailDetails(trail) {
    if (navigationLocked || !trail) return

    closePlanner()

    setRecordingMode(false)
    setSelectedTrail(trail)
    setDetailTrail(trail)
    setDetailLinkError('')

    try {
      const url = createTrailShareURL(trail)

      window.history.replaceState(
        window.history.state,
        '',
        url
      )

    } catch (error) {
      setDetailLinkError(error.message)
    }
  }

  function openTrailShare(trail) {
    if (navigationLocked || !trail) return

    setShareTrail(trail)
  }

  function openGPXImporter() {
    if (navigationLocked) return

    clearTrailDetails()

    closePlanner()
    setRecordingMode(false)
    setSelectedTrail(null)
    setGpxPreview(null)
    setSuccessMessage('')
    setGpxMode(true)
  }

  function closeGPXImporter() {
    setGpxMode(false)
    setGpxPreview(null)
  }

  function handleGPXPreview(data) {
    if (!data) {
      setGpxPreview(null)
      return
    }

    setGpxPreview({
      id: 'gpx-preview',

      name: data.name,

      description: data.description,

      coordinates: data.coordinates,

      mapSegments: data.mapSegments,

      distance: data.statistics.distanceKm,

      duration: Number.isFinite(data.statistics.duration)
        ? formatDuration(data.statistics.duration)
        : '—',

      difficulty: '—',

      isGPXPreview: true
    })
  }

  async function handleSaveGPX(data) {
    if (!user?.id) {
      throw new Error(
        'Kullanıcı bilgisi bulunamadı.'
      )
    }

    const { gpx } = data

    const statistics = gpx.statistics

    const coordinates = gpx.segments.flatMap(
      segment => segment.map((point, index) => [
        point.latitude,
        point.longitude,
        point.altitude ?? null,
        point.timestamp ?? null,
        index === 0
      ])
    )

    const savedResponse = await saveTrail({
      user_id: user.id,

      name: data.name,

      description: data.description,

      location: data.location,

      category: data.category,

      difficulty: data.difficulty,

      distance: statistics.distanceKm,

      duration: statistics.duration,

      elevation_gain: statistics.elevationGain,

      max_elevation: statistics.maxElevation,

      source_trail_id: null,

      source_type: gpx.sourceType === 'track'
        ? 'gpx-track'
        : 'gpx-route',

      coordinates
    })

    try {
      const response = await getTrails()

      const updatedTrails = formatDatabaseTrails(
        response.trails
      )

      setDatabaseTrails(updatedTrails)

      const savedTrail = updatedTrails.find(
        trail =>
          trail.databaseId === savedResponse.trail_id
      )

      setSelectedTrail(savedTrail ?? null)
      setApiError('')

    } catch (error) {
      setApiError(
        'GPX rotası kaydedildi ancak liste yenilenemedi: ' +
        error.message
      )
    }

    setGpxMode(false)
    setGpxPreview(null)

    setOnlyFavorites(false)
    setOnlyCommunity(true)

    setSearch('')
    setDifficulty('Tümü')

    setSuccessMessage(
      'GPX rotası başarıyla kaydedildi ve yayınlandı!'
    )
  }

  function handleExportGPX(trail) {
    try {
      const hasImportedTimestamps =
        trail.source_type === 'gpx-track' ||
        trail.source_type === 'gpx-route'

      downloadGPX(trail, {
        includeTimestamps: hasImportedTimestamps
      })

    } catch (error) {
      window.alert(
        error.message || 'GPX dosyası oluşturulamadı.'
      )
    }
  }

  // ========================================
  // GPS HARİTA NOKTALARI
  // ========================================

  const visibleGPSPosition = simulation.active

    ? simulation.position

    : tracking.isRecording && !tracking.error

      ? tracking.currentPosition

      : null

  const activityStartPoint =
    tracking.coordinates.length > 0
      ? tracking.coordinates[0]
      : null

  const activityEndPoint =
    tracking.coordinates.length > 0
      ? tracking.coordinates[
          tracking.coordinates.length - 1
        ]
      : null

  // ========================================
  // UYGULAMA ARAYÜZÜ
  // ========================================

  return (

    <div className="app">

      {/* NAVBAR */}

      <header className="navbar">

        <div className="logo">
          <Mountain size={32} />
          <span>TrailExplorer</span>
        </div>

        <nav>

          <button
            disabled={navigationLocked}
            onClick={openDiscovery}
          >
            <Compass size={18} />
            Rotaları Keşfet
          </button>

          <button
            className={onlyCommunity ? 'active' : ''}
            disabled={navigationLocked}
            onClick={openCommunity}
          >
            <Users size={18} />
            Topluluk Rotaları
          </button>

          <button
            disabled={navigationLocked}
            onClick={openFavorites}
          >
            <Heart size={18} />
            Favorilerim ({favorites.length})
          </button>

          <button
            className={planningMode ? 'active' : ''}
            onClick={openPlanner}
            disabled={navigationLocked}
          >
            <Route size={18} />
            Rota Planla
          </button>

          <button
            className={activityMode ? 'active' : ''}
            onClick={openRecorder}
            disabled={navigationLocked}
          >
            <Footprints size={18} />

            {tracking.isRecording
              ? 'Yürüyüş Kaydı Aktif'
              : 'Yürüyüşü Kaydet'}
          </button>

          <button
            className={gpxMode ? 'active' : ''}
            onClick={openGPXImporter}
            disabled={navigationLocked}
          >
            <Upload size={18} />
            GPX Yükle
          </button>

        </nav>

      </header>

      {/* ANA İÇERİK */}

      <main className="main-layout">

        {/* SOL MENÜ */}

        <aside className="sidebar">

          <OfflineMapManager />

              <OfflineTrailManager

                availableTrails={databaseTrails}

                records={offlineTrails}

                onRecordsChange={setOfflineTrails}

                onShow={handleSelectTrail}

                onFollow={openFollower}

                isOffline={isAppOffline}

                disabled={navigationLocked}

                onDeleted={id => {

                  if (selectedTrail?.id === id) {
                    setSelectedTrail(null)
                  }

                  if (detailTrail?.id === id) {
                    clearTrailDetails()
                  }

                }}

              />

          <CulturalGuide

            key={simulation.active
              ? 'simulated-cultural-guide'
              : 'real-cultural-guide'}

            position={visibleGPSPosition}

            accuracy={

              simulation.active

                ? simulation.position?.accuracy

                : tracking.accuracy

            }

            simulated={simulation.active}

          />

          {isAppOffline && (

            <div
              className="offline-app-notice"
              role="status"
            >

              <Info size={22} />

              <div>

                <strong>Çevrimdışı mod</strong>

                <p>

                  Yerel rotaları ve indirilen
                  haritaları kullanabilirsin.

                </p>

                <small>

                  Topluluk rotaları ve sunucu
                  favorileri internet bağlantısı
                  gerektirir.

                  Bağlantı geri geldiğinde
                  sayfayı yenileyebilirsin.

                </small>

              </div>

            </div>

          )}

          {favoriteError &&
            (
              !isAppOffline ||
              !/failed to fetch|networkerror|load failed/i.test(
                favoriteError
              )
            ) && (

            <div
              className="gpx-error"
              role="alert"
            >

              <Info size={20} />

              <span>{favoriteError}</span>

            </div>

          )}

          {detailLinkError && (
            <div
              className="gpx-error"
              role="alert"
            >
              <Info size={20} />

              <span>{detailLinkError}</span>

              <button
                type="button"
                onClick={clearTrailDetails}
                className="td-close-button"
                aria-label="Hata mesajını kapat"
              >
                X
              </button>
            </div>
          )}

          {/* BAŞARI MESAJI */}

          {successMessage && (
            <div className="activity-success-message">
              {successMessage}
            </div>
          )}

          {/* YÜRÜYÜŞ KAYIT PANELİ */}

          {followedTrail && !tracking.isFinished && (
            <RouteFollower
              trail={followedTrail}
              following={following}
              gpsError={simulation.active ? null : tracking.error}

              walkedDistance={
                simulation.active
                  ? simulation.walkedDistance
                  : tracking.statistics.distance
              }

              isRecording={
                simulation.active || tracking.isRecording
              }

              isPaused={
                !simulation.active && tracking.isPaused
              }

              elapsedTime={formatDuration(
                simulation.active
                  ? simulation.elapsedSeconds
                  : tracking.duration
              )}

              simulation={
                simulation.available
                  ? simulation
                  : null
              }

              onStartSimulation={() => {

                if (tracking.isRecording) {
                  tracking.pauseTracking()
                }

                simulation.start()

              }}
              onStart={tracking.startTracking}
              onPause={tracking.pauseTracking}
              onResume={tracking.resumeTracking}
              onFinish={tracking.stopTracking}
              onClose={() => {
                simulation.stop()
                closeFollower()
              }}
            />
          )}

          {(recordingMode || (followedTrail && tracking.isFinished)) && (
            <ActivityRecorder
              tracking={tracking}
              onSave={handleSaveActivity}
              onClose={closeRecorder}
              saving={savingActivity}
              saveError={saveError}
            />
          )}

          {/* ROTA PLANLAMA PANELİ */}

          {planningMode && (
            <RoutePlanner
              start={startPoint}
              end={endPoint}
              route={plannedRoute}
              loading={routingLoading}
              error={routingError}
              onCalculate={handleCalculateRoute}
              onStartNavigation={handleStartPlannedNavigation}
              onSelectRoute={selectPlannedRoute}
              onReset={resetPlanner}
              onClose={closePlanner}
              waypoints={plannerWaypoints}
              addingWaypoint={addingWaypoint}
              mode={plannerMode}
              profile={plannerProfile}
              preference={plannerPreference}
              onAddWaypoint={toggleWaypointSelection}
              onRemoveWaypoint={removePlannerWaypoint}
              onModeChange={value => {

                if (routingLoading) return

                setAddingWaypoint(false)

                changePlannerOption(
                  setPlannerMode,
                  value
                )

              }}
              onProfileChange={value =>
                changePlannerOption(setPlannerProfile, value)
              }
              onPreferenceChange={value =>
                changePlannerOption(setPlannerPreference, value)
              }
            />
          )}

          {/* GPX YÜKLEME PANELİ */}

          {gpxMode && (
            <GPXImporter
              onPreview={handleGPXPreview}
              onSave={handleSaveGPX}
              onClose={closeGPXImporter}
            />
          )}

          {/* KEŞİF ALANI */}

          {detailTrail &&
            !activityMode &&
            !gpxMode &&
            !planningMode && (

              <TrailDetails
                trail={detailTrail}
                isFavorite={
                  favorites.includes(detailTrail.id)
                }
                onToggleFavorite={
                  canChangeFavorites
                    ? toggleFavorite
                    : undefined
                }
                onFollow={openFollower}
                onExport={handleExportGPX}
                onShare={openTrailShare}
                onClose={clearTrailDetails}
              />

          )}

          {!activityMode && !gpxMode && !detailTrail && (

            <>

              <h1>
                {onlyCommunity
                  ? 'Topluluk Rotaları'
                  : 'Doğayı Keşfet'}
              </h1>

              <p className="subtitle">
                {onlyCommunity
                  ? 'Kullanıcıların yayınladığı rotaları keşfet.'
                  : 'Bir sonraki maceranı keşfet.'}
              </p>

              {/* ARAMA KUTUSU */}

              <div className="search-box">

                <Search size={20} />

                <input
                  type="text"
                  placeholder="Rota, konum veya kullanıcı ara..."
                  value={search}
                  onChange={event =>
                    setSearch(event.target.value)
                  }
                />

              </div>

              {/* ZORLUK FİLTRESİ */}

              <div className="filters">

                <select
                  value={difficulty}
                  onChange={event =>
                    setDifficulty(event.target.value)
                  }
                >
                  <option value="Tümü">
                    Tüm zorluk seviyeleri
                  </option>

                  <option value="Kolay">
                    Kolay
                  </option>

                  <option value="Orta">
                    Orta
                  </option>

                  <option value="Zor">
                    Zor
                  </option>

                </select>

              </div>

              <h3>
                {onlyFavorites
                  ? 'Favorilerim'
                  : onlyCommunity
                    ? 'Paylaşılan Yürüyüşler'
                    : 'Yürüyüş Rotaları'}
              </h3>

              <p className="result-count">
                {filteredTrails.length} rota bulundu
              </p>

              {/* YÜKLEME DURUMU */}

              {loading && (
                <p>Rotalar yükleniyor...</p>
              )}

              {/* API HATA MESAJI */}

              {apiError &&
                (
                  !isAppOffline ||
                  !/^(failed to fetch|networkerror|load failed)/i.test(
                    apiError
                  )
                ) && (
                <p style={{ color: 'red' }}>
                  Bağlantı hatası: {apiError}
                </p>
              )}

              {/* ANONİM KULLANICI */}

              {user && (
                <div className="current-user">
                  <User size={15} />
                  <span>{user.display_name}</span>
                </div>
              )}

              {/* ROTA KARTLARI */}

              <div className="trail-list">

                {filteredTrails.map(trail => (

                  <article
                    className={`trail-card ${
                      selectedTrail?.id === trail.id
                        ? 'selected'
                        : ''
                    }`}
                    key={trail.id}
                  >

                    {/* ROTA FOTOĞRAFI */}

                    {trail.image &&
                      !failedTrailImages.has(trail.image) ? (

                      <img
                        src={trail.image}
                        alt={trail.name}
                        className="trail-image"
                        loading="lazy"

                        onError={() => {

                          setFailedTrailImages(previous => {

                            if (previous.has(trail.image)) {
                              return previous
                            }

                            const next = new Set(previous)

                            next.add(trail.image)

                            return next

                          })

                        }}
                      />

                    ) : (

                      <div className="trail-image-placeholder">

                        <Mountain size={40} />

                        <span>
                          Rota fotoğrafı bulunmuyor
                        </span>

                      </div>

                    )}

                    {/* ROTA KAYNAĞI */}

                    <div className="trail-source-row">

                      <span
                        className={`trail-source ${
                          trail.isCommunityTrail
                            ? 'community'
                            : 'suggested'
                        }`}
                      >

                        {trail.isCommunityTrail
                          ? <Users size={13} />
                          : <Compass size={13} />}

                        {trail.isCommunityTrail
                          ? 'Topluluk Rotası'
                          : 'Örnek Rota'}

                      </span>

                    </div>

                    {/* ROTA BAŞLIĞI */}

                    <div className="trail-card-header">

                      <h3>{trail.name}</h3>

                      <button
                        className="favorite-button"
                        disabled={!canChangeFavorites}
                        aria-pressed={
                          favorites.includes(trail.id)
                        }
                        onClick={() =>
                          toggleFavorite(trail.id)
                        }
                        aria-label="Favori durumunu değiştir"
                      >

                        <Heart
                          size={22}
                          color={
                            favorites.includes(trail.id)
                              ? '#e74c3c'
                              : '#64748b'
                          }
                          fill={
                            favorites.includes(trail.id)
                              ? '#e74c3c'
                              : 'none'
                          }
                        />

                      </button>

                    </div>

                    {/* ROTAYI YAYINLAYAN KULLANICI */}

                    {trail.isCommunityTrail && (

                      <div className="trail-author">

                        <div className="trail-author-avatar">
                          <User size={17} />
                        </div>

                        <div>

                          <strong>
                            {trail.display_name ||
                              'Misafir Kullanıcı'}
                          </strong>

                          <span>
                            {trail.user_id === user?.id
                              ? 'Senin yayınladığın rota'
                              : 'Rotayı yayınlayan kullanıcı'}
                          </span>

                        </div>

                      </div>

                    )}

                    {/* KONUM */}

                    <p className="location">
                      <MapPin size={15} />
                      {trail.location}
                    </p>

                    {/* ROTA İSTATİSTİKLERİ */}

                    <div className="trail-stats">

                      <span>
                        <Route size={16} />
                        {trail.distance} km
                      </span>

                      <span>
                        <Clock size={16} />
                        {trail.duration}
                      </span>

                    </div>

                    {/* YÜKSELİŞ BİLGİSİ */}

                    {Number.isFinite(
                      trail.elevationGain
                    ) && (

                      <p className="trail-elevation">
                        <Mountain size={15} />
                        {Math.round(trail.elevationGain)} m
                        toplam yükseliş
                      </p>

                    )}

                    {/* ZORLUK SEVİYESİ */}

                    <span
                      className={`difficulty ${trail.difficulty}`}
                    >
                      {trail.difficulty}
                    </span>

                    {/* HARİTADA GÖSTER */}

                    <button
                      className="view-trail-button"
                      onClick={() =>
                        handleSelectTrail(trail)
                      }
                      disabled={
                        navigationLocked ||
                        !trail.coordinates?.length
                      }
                    >
                      <MapPin size={16} />
                      Haritada Göster
                    </button>

                    <button
                      type="button"
                      className="trail-details-button"
                      onClick={() => openTrailDetails(trail)}
                      disabled={navigationLocked}
                    >
                      <Info size={16} />
                      Rota Detayları
                    </button>

                    <button
                      type="button"
                      className="follow-trail-button"
                      onClick={() => openFollower(trail)}
                      disabled={
                        navigationLocked ||
                        (trail.segment_count ?? 1) > 1 ||
                        calculateRouteDistance(trail.coordinates) <= 0
                      }
                      title={
                        (trail.segment_count ?? 1) > 1
                          ? 'Çok segmentli rota takibi henüz desteklenmiyor.'
                          : 'Bu rotayı takip et'
                      }
                    >
                      <Compass size={16} />
                      Bu Rotayı Takip Et
                    </button>

                    <button
                      type="button"
                      className="gpx-export-button"
                      onClick={() => handleExportGPX(trail)}
                      disabled={
                        navigationLocked ||
                        !trail.isCommunityTrail ||
                        (trail.coordinates?.length ?? 0) < 2
                      }
                      title={
                        trail.isCommunityTrail
                          ? 'Rotayı GPX dosyası olarak indir'
                          : 'Örnek rotalar dışa aktarılamaz'
                      }
                    >
                      <Download size={16} />
                      GPX İndir
                    </button>

                  </article>

                ))}

                {!loading &&
                  filteredTrails.length === 0 && (

                  <p>
                    Aramana uygun rota bulunamadı.
                  </p>

                )}

              </div>

            </>

          )}

        </aside>

        {/* HARİTA ALANI */}

        <section
          className={`map-area ${
            planningMode ? 'planning-mode' : ''
          }`}
        >

          <MapContainer
            center={[36.60, 30.50]}
            zoom={9}
            scrollWheelZoom={true}
            className="map"
          >

            {/* OPENSTREETMAP */}

            <OfflineMapLayer />

            <CulturalPoiLayer />

            {/* HARİTA KONTROLÜ */}

            <MapController selectedTrail={mapTrail} />

            {/* GPS HARİTA KONTROLÜ */}

            <GPSMapController
              position={visibleGPSPosition}
              enabled={
                activityMode &&
                (
                  simulation.active ||
                  tracking.isRecording
                )
              }
            />

            {/* HARİTA TIKLAMA KONTROLÜ */}

            <MapClickHandler
              enabled={planningMode}
              onMapClick={handleMapClick}
            />

            {/* ALTERNATIVE ROUTES */}

            {planningMode &&
              plannedRoute?.routeOptions
                ?.filter(candidate =>
                  candidate.route_id !==
                    plannedRoute.route_id
                )
                .map(candidate => (

                  <Polyline

                    key={`alternative-${candidate.route_id}`}

                    positions={candidate.coordinates}

                    bubblingMouseEvents={false}

                    pathOptions={{

                      color: '#94a3b8',

                      weight: 7,

                      opacity: 0.8,

                      lineCap: 'round',

                      lineJoin: 'round'

                    }}

                    eventHandlers={{

                      click: () =>

                        selectPlannedRoute(
                          candidate.route_id
                        )

                    }}

                  />

                ))}

            {/* PLANLANAN ROTA BAŞLANGICI */}

            {planningMode && startPoint && (

              <CircleMarker
                center={startPoint}
                radius={10}
                bubblingMouseEvents={false}
                pathOptions={{
                  color: '#ffffff',
                  weight: 3,
                  fillColor: '#16a34a',
                  fillOpacity: 1
                }}
              >

                <Popup>
                  <strong>Başlangıç noktası</strong>
                </Popup>

              </CircleMarker>

            )}

            {/* ROTA ARA NOKTALARI */}

            {planningMode &&
              plannerWaypoints.map((point, index) => (

                <CircleMarker
                  key={`waypoint-${index}-${point.join(',')}`}
                  center={point}
                  radius={8}
                  bubblingMouseEvents={false}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 2,
                    fillColor: '#d97706',
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>Ara nokta {index + 1}</strong>
                    <p>
                      {point[0].toFixed(5)}, {point[1].toFixed(5)}
                    </p>
                  </Popup>
                </CircleMarker>

              ))}

            {/* PLANLANAN ROTA BİTİŞİ */}

            {planningMode && endPoint && (

              <CircleMarker
                center={endPoint}
                radius={10}
                bubblingMouseEvents={false}
                pathOptions={{
                  color: '#ffffff',
                  weight: 3,
                  fillColor: '#dc2626',
                  fillOpacity: 1
                }}
              >

                <Popup>
                  <strong>Bitiş noktası</strong>
                </Popup>

              </CircleMarker>

            )}

            {/* OFFLINE SNAPPED POINTS */}

            {planningMode &&
              plannedRoute?.routing_mode === 'offline' &&
              [
                plannedRoute.startSnap,
                plannedRoute.endSnap
              ].map((snap, index) => (

                <CircleMarker

                  key={`offline-snap-${index}`}

                  center={snap.coordinate}

                  radius={6}

                  bubblingMouseEvents={false}

                  pathOptions={{

                    color: '#ffffff',

                    weight: 2,

                    fillColor: '#2563eb',

                    fillOpacity: 1

                  }}

                >

                  <Popup>

                    <strong>

                      {index === 0
                        ? 'Yola eşlenen başlangıç'
                        : 'Yola eşlenen bitiş'}

                    </strong>

                    <p>

                      Seçilen noktaya uzaklık:
                      {' '}
                      {snap.distanceMeters.toFixed(1)} m

                    </p>

                  </Popup>

                </CircleMarker>

              ))}

            {/* PLANNED ROUTE */}

            {planningMode && plannedRoute && (

              <Polyline
                positions={plannedRoute.coordinates}
                pathOptions={{
                  color: plannedRoute.routing_mode === 'manual'
                    ? '#7c3aed'
                    : '#2563eb',
                  dashArray: plannedRoute.routing_mode === 'manual'
                    ? '8 6'
                    : undefined,
                  weight: 6,
                  opacity: 0.95
                }}
              >

                <Popup>

                  <strong>
                    Planlanan yürüyüş rotası
                  </strong>

                  <p>
                    Mesafe: {plannedRoute.distance.toFixed(3)} km
                  </p>

                  <p>
                    Tahmini süre: {
                      Number.isFinite(plannedRoute.duration)
                        ? `${Math.round(plannedRoute.duration / 60)} dk`
                        : '—'
                    }
                  </p>

                  <p>
                    Yükseliş: {
                      plannedRoute.elevation_gain ?? '—'
                    } m
                  </p>

                </Popup>

              </Polyline>

            )}

            {/* SEÇİLEN YÜRÜYÜŞ ROTASI */}

            {mapTrail?.coordinates?.length > 1 && (

                <Polyline
                  key={`route-${mapTrail.id}`}
                  positions={
                    mapTrail.mapSegments?.length
                      ? mapTrail.mapSegments
                      : mapTrail.coordinates
                  }
                  pathOptions={{
                    color: '#16a34a',
                    weight: followedTrail ? 9 : 7,
                    dashArray: mapTrail.isGPXPreview
                      ? '10 8'
                      : undefined,
                    opacity: 1,
                    lineCap: 'round',
                    lineJoin: 'round'
                  }}
                >
                  <Popup>
                    <strong>{mapTrail.name}</strong>

                    {mapTrail.isCommunityTrail && (
                      <p>
                        Yayınlayan: {mapTrail.display_name}
                      </p>
                    )}

                    <p>
                      {mapTrail.distance} km · {mapTrail.difficulty}
                    </p>

                    <p>
                      Süre: {mapTrail.duration}
                    </p>

                    {mapTrail.description && (
                      <p>{mapTrail.description}</p>
                    )}

                  </Popup>
                </Polyline>

              )}

            {/* SEÇİLEN ROTANIN BAŞLANGIÇ NOKTASI */}

            {mapTrail?.coordinates?.length > 0 && (

                <CircleMarker
                  key={`start-${mapTrail.id}`}
                  center={routeStart}
                  radius={9}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#16a34a',
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>{isLoop ? 'Başlangıç ve bitiş noktası' : 'Başlangıç noktası'}</strong>
                    <p>{mapTrail.name}</p>
                  </Popup>
                </CircleMarker>

              )}

            {/* SEÇİLEN ROTANIN BİTİŞ NOKTASI */}

            {mapTrail?.coordinates?.length > 1 && !isLoop && (

                <CircleMarker
                  key={`end-${mapTrail.id}`}
                  center={routeEnd}
                  radius={9}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#dc2626',
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>Bitiş noktası</strong>
                    <p>{mapTrail.name}</p>
                  </Popup>
                </CircleMarker>

              )}

            {/* CANLI GPS GÜZERGÂHI */}

            {activityMode &&
              !simulation.active &&
              tracking.segments.map((segment, index) => (

                segment.length > 1 && (

                  <Polyline
                    key={`activity-segment-${index}`}
                    positions={segment}
                    pathOptions={{
                      color: '#f97316',
                      weight: 6,
                      opacity: 1,
                      lineCap: 'round',
                      lineJoin: 'round'
                    }}
                  />

                )

              ))}

            {/* SIMULATED WALKING TRACK */}

            {activityMode && simulation.active && (

              <SimulationTrackLayer

                position={simulation.position}

              />

            )}

            {/* YÜRÜYÜŞ BAŞLANGIÇ NOKTASI */}

            {recordingMode && activityStartPoint && (

              <CircleMarker
                center={activityStartPoint}
                radius={9}
                pathOptions={{
                  color: '#ffffff',
                  weight: 3,
                  fillColor: '#16a34a',
                  fillOpacity: 1
                }}
              >

                <Popup>
                  Yürüyüş başlangıcı
                </Popup>

              </CircleMarker>

            )}

            {/* GPS LOCATION CONTROL */}

            <GPSLocationLayer
              key={
                simulation.active
                  ? 'simulation-gps'
                  : tracking.isRecording
                    ? 'live-gps'
                    : 'standalone-gps'
              }
              recording={
                simulation.active ||
                tracking.isRecording
              }
              livePosition={
                simulation.active
                  ? simulation.position
                  : tracking.displayPosition
              }
              gpsError={
                simulation.active
                  ? null
                  : tracking.error
              }
            />

            {/* YÜRÜYÜŞ BİTİŞ NOKTASI */}

            {recordingMode &&
              tracking.isFinished &&
              activityEndPoint && (

                <CircleMarker
                  center={activityEndPoint}
                  radius={9}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#dc2626',
                    fillOpacity: 1
                  }}
                >

                  <Popup>
                    Yürüyüş bitiş noktası
                  </Popup>

                </CircleMarker>

              )}

          </MapContainer>

        </section>

      </main>

      {shareTrail && createPortal(
        <TrailShare
          trail={shareTrail}
          onClose={closeShare}
        />,
        document.body
      )}

    </div>

  )
}

export default App
