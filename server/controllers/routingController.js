import process from 'node:process'

import 'dotenv/config'

// ==========================================
// TRAILEXPLORER - ADVANCED ROUTING CONTROLLER
// ==========================================

const ORS_BASE_URL =
  'https://api.heigit.org/openrouteservice/v2/directions'

const ALLOWED_PROFILES = [
  'foot-walking',
  'foot-hiking'
]

const ALLOWED_PREFERENCES = [
  'recommended',
  'shortest',
  'fastest'
]

const MAX_WAYPOINTS = 20

// ==========================================
// VALIDATE COORDINATES
// ==========================================

function isValidPoint(point) {

  return (
    Array.isArray(point) &&
    point.length === 2 &&
    point.every(Number.isFinite) &&
    Math.abs(point[0]) <= 90 &&
    Math.abs(point[1]) <= 180
  )

}

// ==========================================
// FORMAT ROUTE RESPONSE
// ==========================================

function formatRoute(feature, configuration) {

  const summary = feature.properties?.summary

  const geometry = feature.geometry?.coordinates

  if (
    !summary ||
    !Number.isFinite(summary.distance) ||
    !Number.isFinite(summary.duration) ||
    summary.distance < 0 ||
    summary.duration < 0 ||
    feature.geometry?.type !== 'LineString' ||
    !Array.isArray(geometry) ||
    geometry.length < 2
  ) {

    throw new Error(
      'Geçersiz rota verisi alındı.'
    )

  }

  const coordinates = geometry.map(point => {

    const coordinate = [
      point[1],
      point[0]
    ]

    if (!isValidPoint(coordinate)) {

      throw new Error(
        'Geçersiz rota koordinatı.'
      )

    }

    return coordinate

  })

  const elevationProfile = geometry.map(
    (point, index) => ({
      index,
      elevation: Number.isFinite(point[2])
        ? point[2]
        : null
    })
  )

  return {

    coordinates,

    distance: Number(
      (summary.distance / 1000).toFixed(2)
    ),

    distance_meters: summary.distance,

    duration: Math.round(summary.duration),

    elevation_gain:
      feature.properties.ascent ?? null,

    elevation_loss:
      feature.properties.descent ?? null,

    elevation_profile: elevationProfile,

    profile: configuration.profile,

    preference: configuration.preference,

    waypoints: configuration.waypoints,

    waypoint_count:
      configuration.waypoints.length,

    source: 'openrouteservice',

    routing_mode: 'automatic'

  }

}

// ==========================================
// CALCULATE ROUTE
// ==========================================

export async function calculateRoute(req, res) {

  try {

    const {

      start,

      end,

      waypoints = [],

      profile = 'foot-hiking',

      preference = 'recommended'

    } = req.body || {}

    // --------------------------------------
    // VALIDATE START AND END
    // --------------------------------------

    if (
      !isValidPoint(start) ||
      !isValidPoint(end)
    ) {

      return res.status(400).json({

        success: false,

        message:
          'Geçerli başlangıç ve bitiş noktaları gerekli.'

      })

    }

    // --------------------------------------
    // VALIDATE WAYPOINTS
    // --------------------------------------

    if (!Array.isArray(waypoints)) {

      return res.status(400).json({

        success: false,

        message:
          'Ara noktalar bir koordinat listesi olmalıdır.'

      })

    }

    if (waypoints.length > MAX_WAYPOINTS) {

      return res.status(400).json({

        success: false,

        message:
          `En fazla ${MAX_WAYPOINTS} ara nokta eklenebilir.`

      })

    }

    if (!waypoints.every(isValidPoint)) {

      return res.status(400).json({

        success: false,

        message:
          'Geçersiz ara nokta koordinatı.'

      })

    }

    // --------------------------------------
    // VALIDATE ROUTING OPTIONS
    // --------------------------------------

    if (!ALLOWED_PROFILES.includes(profile)) {

      return res.status(400).json({

        success: false,

        message:
          'Geçersiz yürüyüş profili.'

      })

    }

    if (
      !ALLOWED_PREFERENCES.includes(preference)
    ) {

      return res.status(400).json({

        success: false,

        message:
          'Geçersiz rota tercihi.'

      })

    }

    // --------------------------------------
    // CHECK ROUTE POINTS
    // --------------------------------------

    const allPoints = [

      start,

      ...waypoints,

      end

    ]

    const uniquePoints = new Set(
      allPoints.map(point => point.join(','))
    )

    if (uniquePoints.size < 2) {

      return res.status(400).json({

        success: false,

        message:
          'Rota en az iki farklı nokta içermelidir.'

      })

    }

    const hasConsecutiveDuplicates =
      allPoints.some((point, index) => {

        if (index === 0) return false

        const previous = allPoints[index - 1]

        return (
          point[0] === previous[0] &&
          point[1] === previous[1]
        )

      })

    if (hasConsecutiveDuplicates) {

      return res.status(400).json({

        success: false,

        message:
          'Ardışık rota noktaları aynı olamaz.'

      })

    }

    // --------------------------------------
    // CHECK API KEY
    // --------------------------------------

    if (!process.env.ORS_API_KEY) {

      return res.status(500).json({

        success: false,

        message:
          'API anahtarı bulunamadı.'

      })

    }

    // --------------------------------------
    // PREPARE ORS REQUEST
    // --------------------------------------

    const url =
      `${ORS_BASE_URL}/${profile}/geojson`

    const requestBody = {

      coordinates: allPoints.map(
        ([latitude, longitude]) => [
          longitude,
          latitude
        ]
      ),

      preference,

      elevation: true,

      instructions: true,

      language: 'tr'

    }

    // Request alternatives for routes without
    // intermediate waypoints.

    const alternativesRequested =
      waypoints.length === 0

    let alternativesFallback = false

    if (alternativesRequested) {

      requestBody.alternative_routes = {

        target_count: 3,

        share_factor: 0.8,

        weight_factor: 1.6

      }

    }

    // --------------------------------------
    // CALCULATE ROUTE
    // --------------------------------------

    async function requestORS(body) {

      return fetch(url, {

        method: 'POST',

        headers: {

          Authorization:
            process.env.ORS_API_KEY,

          'Content-Type':
            'application/json'

        },

        body: JSON.stringify(body),

        signal:
          AbortSignal.timeout(30000)

      })

    }

    let response = await requestORS(requestBody)

    // Retry without alternatives if the upstream
    // routing engine rejects the alternative request.

    if (

      alternativesRequested &&

      !response.ok &&

      [400, 404, 422].includes(response.status)

    ) {

      console.warn(
        'Alternative routing unavailable. Retrying single route.'
      )

      await response.text()

      delete requestBody.alternative_routes

      alternativesFallback = true

      response = await requestORS(requestBody)

    }

    if (!response.ok) {

      console.error(
        'ORS HTTP Status:',
        response.status
      )

      let message =
        'Yürüyüş güzergâhı hesaplanamadı.'

      if (response.status === 429) {

        message =
          'Rota hesaplama istek sınırına ulaşıldı.'

      } else if (
        [400, 404].includes(response.status)
      ) {

        message =
          'Seçilen noktalar arasında uygun bir güzergâh bulunamadı veya rota seçenekleri desteklenmiyor.'

      }

      return res.status(502).json({

        success: false,

        message,

        ors_status: response.status

      })

    }

    const data = await response.json()

    const features = Array.isArray(data.features)

      ? data.features

      : []

    if (features.length === 0) {

      return res.status(404).json({

        success: false,

        message:
          'Uygun yürüyüş güzergâhı bulunamadı.'

      })

    }

    // --------------------------------------
    // FORMAT AND VALIDATE ALL ROUTES
    // --------------------------------------

    const routes = []

    const seenGeometries = new Set()

    for (const feature of features) {

      try {

        const candidate = formatRoute(feature, {

          profile,

          preference,

          waypoints

        })

        const geometryKey = JSON.stringify(
          candidate.coordinates
        )

        if (seenGeometries.has(geometryKey)) {
          continue
        }

        seenGeometries.add(geometryKey)

        routes.push(candidate)

      } catch (error) {

        console.warn(
          'Invalid route skipped:',
          error.message
        )

      }

    }

    if (routes.length === 0) {

      return res.status(502).json({

        success: false,

        message:
          'Geçerli güzergâh verisi alınamadı.'

      })

    }

    // --------------------------------------
    // SORT BY USER PREFERENCE
    // --------------------------------------

    if (preference === 'shortest') {

      routes.sort((a, b) =>

        a.distance_meters - b.distance_meters ||

        a.duration - b.duration

      )

    } else if (preference === 'fastest') {

      routes.sort((a, b) =>

        a.duration - b.duration ||

        a.distance_meters - b.distance_meters

      )

    }

    // For recommended routes, preserve the
    // routing engine's original ranking.

    const availableRoutes = routes
      .slice(0, 3)
      .map((route, index) => ({

        ...route,

        route_id: `route-${index + 1}`,

        rank: index + 1

      }))

    const minimumDistance = Math.min(

      ...availableRoutes.map(
        route => route.distance_meters
      )

    )

    const minimumDuration = Math.min(

      ...availableRoutes.map(
        route => route.duration
      )

    )

    const finalRoutes = availableRoutes.map(route => ({

      ...route,

      is_shortest:
        route.distance_meters === minimumDistance,

      is_fastest:
        route.duration === minimumDuration,

      extra_distance_meters: Math.round(

        route.distance_meters - minimumDistance

      )

    }))

    const alternativeStatus =

      alternativesFallback
        ? 'fallback'

        : !alternativesRequested
          ? 'waypoints'

          : finalRoutes.length > 1
            ? 'available'

            : 'single-route'

    // --------------------------------------
    // BACKWARD-COMPATIBLE RESPONSE
    // --------------------------------------

    return res.json({

      success: true,

      route: finalRoutes[0],

      routes: finalRoutes,

      route_count: finalRoutes.length,

      alternative_count: finalRoutes.length - 1,

      alternatives_requested: alternativesRequested,

      alternative_status: alternativeStatus

    })

  } catch (error) {

    console.error(
      'Routing error:',
      error.message
    )

    if (error.name === 'TimeoutError') {

      return res.status(504).json({

        success: false,

        message:
          'Rota hesaplama isteği zaman aşımına uğradı.'

      })

    }

    return res.status(500).json({

      success: false,

      message:
        'Rota hesaplanırken bir hata oluştu.'

    })

  }

}