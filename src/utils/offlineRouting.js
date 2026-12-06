// ==========================================
// TRAILEXPLORER
// OFFLINE ROUTING ENGINE
// Dijkstra and A*
// ==========================================

const EARTH_RADIUS = 6371000

const WALKABLE_HIGHWAYS = new Set([
  'path',
  'footway',
  'track'
])

const ALLOWED_ACCESS = new Set([
  'yes',
  'designated',
  'permissive'
])

// ==========================================
// COORDINATE VALIDATION
// ==========================================

function isValidCoordinate(point) {

  return (

    Array.isArray(point) &&

    point.length === 2 &&

    point.every(Number.isFinite) &&

    Math.abs(point[0]) <= 90 &&

    Math.abs(point[1]) <= 180

  )

}

// ==========================================
// HAVERSINE DISTANCE - METERS
// ==========================================

export function haversineDistance(a, b) {

  const rad = value => value * Math.PI / 180

  const lat1 = rad(a[0])

  const lat2 = rad(b[0])

  const dLat = rad(b[0] - a[0])

  const dLon = rad(b[1] - a[1])

  const value =

    Math.sin(dLat / 2) ** 2 +

    Math.cos(lat1) *

    Math.cos(lat2) *

    Math.sin(dLon / 2) ** 2

  return 2 * EARTH_RADIUS *

    Math.asin(
      Math.sqrt(
        Math.min(1, Math.max(0, value))
      )
    )

}

// ==========================================
// PEDESTRIAN ACCESS
// Pilot dataset - conservative rules
// ==========================================

function isWalkable(tags) {

  if (!WALKABLE_HIGHWAYS.has(tags.highway)) {
    return false
  }

  if (tags.area === 'yes') {
    return false
  }

  if (

    tags['access:conditional'] ||

    tags['foot:conditional'] ||

    tags['oneway:foot:conditional']

  ) {
    return false
  }

  if (tags.foot !== undefined) {

    return ALLOWED_ACCESS.has(tags.foot)

  }

  if (tags.access !== undefined) {

    return ALLOWED_ACCESS.has(tags.access)

  }

  return true

}

// ==========================================
// BUILD GRAPH
// ==========================================

export function buildRoutingGraph(geojson) {

  if (

    geojson?.type !== 'FeatureCollection' ||

    !Array.isArray(geojson.features)

  ) {

    throw new Error('Invalid GeoJSON dataset.')

  }

  const nodes = new Map()

  const adjacency = new Map()

  const blockedNodes = new Set()

  const stats = {

    roadFeatures: 0,

    acceptedRoads: 0,

    skippedRoads: 0,

    invalidRoads: 0,

    blockedNodes: 0,

    blockedSegments: 0,

    nodes: 0,

    directedEdges: 0

  }

  // --------------------------------------
  // Identify mapped barriers
  // --------------------------------------

  for (const feature of geojson.features) {

    const properties = feature.properties || {}

    const tags = properties.tags || {}

    if (

      feature.geometry?.type === 'Point' &&

      tags.barrier &&

      !ALLOWED_ACCESS.has(tags.foot) &&

      properties.osmId != null

    ) {

      blockedNodes.add(
        String(properties.osmId)
      )

    }

  }

  stats.blockedNodes = blockedNodes.size

  // --------------------------------------
  // Add graph node
  // --------------------------------------

  function addNode(id, coordinate) {

    if (nodes.has(id)) {

      const existing = nodes.get(id)

      if (

        haversineDistance(
          existing,
          coordinate
        ) > 0.1

      ) {

        throw new Error(
          `Inconsistent coordinates for OSM node ${id}`
        )

      }

      return

    }

    nodes.set(id, coordinate)

    adjacency.set(id, new Map())

  }

  // --------------------------------------
  // Add directed graph edge
  // --------------------------------------

  function addEdge(from, to, distance) {

    const edges = adjacency.get(from)

    const existing = edges.get(to)

    if (

      existing === undefined ||

      distance < existing

    ) {

      edges.set(to, distance)

    }

  }

  // --------------------------------------
  // Process road features
  // --------------------------------------

  for (const feature of geojson.features) {

    const properties = feature.properties || {}

    const tags = properties.tags || {}

    if (

      properties.layer !== 'roads' &&

      !tags.highway

    ) {
      continue
    }

    stats.roadFeatures++

    if (!isWalkable(tags)) {

      stats.skippedRoads++

      continue

    }

    const rawCoordinates =
      feature.geometry?.coordinates

    const osmNodeIds =
      properties.osmNodeIds

    if (

      feature.geometry?.type !== 'LineString' ||

      !Array.isArray(rawCoordinates) ||

      !Array.isArray(osmNodeIds) ||

      rawCoordinates.length < 2 ||

      rawCoordinates.length !== osmNodeIds.length ||

      !osmNodeIds.every(
        id => Number.isSafeInteger(id) && id > 0
      )

    ) {

      stats.invalidRoads++

      continue

    }

    const coordinates = rawCoordinates.map(
      point => Array.isArray(point)
        ? [point[1], point[0]]
        : []
    )

    if (!coordinates.every(isValidCoordinate)) {

      stats.invalidRoads++

      continue

    }

    const direction =
      tags['oneway:foot']

    if (

      direction !== undefined &&

      !['yes', '1', 'true', '-1',
        'no', '0', 'false'].includes(direction)

    ) {

      stats.skippedRoads++

      continue

    }

    const forwardOnly =
      ['yes', '1', 'true'].includes(direction)

    const reverseOnly =
      direction === '-1'

    stats.acceptedRoads++

    for (let i = 0; i < coordinates.length - 1; i++) {

      const from = String(osmNodeIds[i])

      const to = String(osmNodeIds[i + 1])

      if (from === to) {
        continue
      }

      if (

        blockedNodes.has(from) ||

        blockedNodes.has(to)

      ) {

        stats.blockedSegments++

        continue

      }

      addNode(from, coordinates[i])

      addNode(to, coordinates[i + 1])

      const distance = haversineDistance(

        nodes.get(from),

        nodes.get(to)

      )

      if (!reverseOnly) {

        addEdge(from, to, distance)

      }

      if (!forwardOnly) {

        addEdge(to, from, distance)

      }

    }

  }

  stats.nodes = nodes.size

  stats.directedEdges = [

    ...adjacency.values()

  ].reduce(

    (total, edges) =>
      total + edges.size,

    0

  )

  return {

    nodes,

    adjacency,

    stats

  }

}

// ==========================================
// SHORTEST PATH ENGINE
// ==========================================

export function findShortestPath(

  graph,

  startId,

  endId,

  algorithm = 'astar'

) {

  if (!['astar', 'dijkstra'].includes(algorithm)) {

    throw new Error('Unsupported routing algorithm.')

  }

  startId = String(startId)

  endId = String(endId)

  if (

    !graph.nodes.has(startId) ||

    !graph.nodes.has(endId)

  ) {

    throw new Error('Start or end node not found.')

  }

  const startedAt = performance.now()

  const open = new Set([startId])

  const visited = new Set()

  const distances = new Map([
    [startId, 0]
  ])

  const previous = new Map()

  const goal = graph.nodes.get(endId)

  function heuristic(id) {

    if (algorithm === 'dijkstra') {
      return 0
    }

    return haversineDistance(

      graph.nodes.get(id),

      goal

    )

  }

  const scores = new Map([
    [startId, heuristic(startId)]
  ])

  while (open.size > 0) {

    let current = null

    let minimumScore = Infinity

    for (const id of open) {

      const score =
        scores.get(id) ?? Infinity

      if (score < minimumScore) {

        current = id

        minimumScore = score

      }

    }

    if (current === null) {
      break
    }

    open.delete(current)

    visited.add(current)

    // ------------------------------------
    // Destination reached
    // ------------------------------------

    if (current === endId) {

      const nodeIds = [endId]

      let cursor = endId

      while (cursor !== startId) {

        cursor = previous.get(cursor)

        nodeIds.push(cursor)

      }

      nodeIds.reverse()

      return {

        algorithm,

        nodeIds,

        coordinates: nodeIds.map(
          id => graph.nodes.get(id)
        ),

        distanceMeters:
          distances.get(endId),

        visitedNodes:
          visited.size,

        executionTimeMs:
          performance.now() - startedAt

      }

    }

    // ------------------------------------
    // Explore neighbouring nodes
    // ------------------------------------

    const neighbours =
      graph.adjacency.get(current)

    for (const [nextId, weight] of neighbours) {

      const tentativeDistance =

        distances.get(current) + weight

      if (

        tentativeDistance >=

        (distances.get(nextId) ?? Infinity)

      ) {
        continue
      }

      previous.set(nextId, current)

      distances.set(
        nextId,
        tentativeDistance
      )

      scores.set(

        nextId,

        tentativeDistance +
          heuristic(nextId)

      )

      open.add(nextId)

    }

  }

  // No connected route exists.

  return null

}

// ==========================================
// CONNECTED COMPONENT ANALYSIS
// Weak connectivity, ignoring direction
// ==========================================

export function getConnectedComponents(graph) {

  const undirected = new Map(

    [...graph.nodes.keys()].map(
      id => [id, new Set()]
    )

  )

  for (const [from, edges] of graph.adjacency) {

    for (const to of edges.keys()) {

      undirected.get(from).add(to)

      undirected.get(to).add(from)

    }

  }

  const visited = new Set()

  const components = []

  for (const id of graph.nodes.keys()) {

    if (visited.has(id)) {
      continue
    }

    const queue = [id]

    const component = []

    visited.add(id)

    for (let i = 0; i < queue.length; i++) {

      const current = queue[i]

      component.push(current)

      for (const neighbour of undirected.get(current)) {

        if (!visited.has(neighbour)) {

          visited.add(neighbour)

          queue.push(neighbour)

        }

      }

    }

    components.push(component)

  }

  return components.sort(
    (a, b) => b.length - a.length
  )

}

// ==========================================
// OFFLINE ROAD SNAPPING
// ==========================================

export const MAX_SNAP_DISTANCE = 50

// ==========================================
// PROJECT POINT ON ROAD SEGMENT
// ==========================================

function projectOnSegment(point, a, b) {

  const radians = Math.PI / 180

  const latScale = EARTH_RADIUS * radians

  const lonScale = latScale *

    Math.cos(point[0] * radians)

  const ax = (a[1] - point[1]) * lonScale

  const ay = (a[0] - point[0]) * latScale

  const bx = (b[1] - point[1]) * lonScale

  const by = (b[0] - point[0]) * latScale

  const dx = bx - ax

  const dy = by - ay

  const lengthSquared =
    dx * dx + dy * dy

  const rawFraction = lengthSquared > 0

    ? -(ax * dx + ay * dy) / lengthSquared

    : 0

  const fraction = Math.max(
    0,
    Math.min(1, rawFraction)
  )

  const coordinate = [

    a[0] + (b[0] - a[0]) * fraction,

    a[1] + (b[1] - a[1]) * fraction

  ]

  return {

    fraction,

    coordinate,

    distanceMeters:
      haversineDistance(point, coordinate)

  }

}

// ==========================================
// FIND NEAREST WALKABLE SEGMENT
// ==========================================

export function snapToRoad(

  graph,

  point,

  maxDistance = MAX_SNAP_DISTANCE

) {

  if (!isValidCoordinate(point)) {

    throw new Error('Invalid snapping coordinate.')

  }

  if (

    !Number.isFinite(maxDistance) ||

    maxDistance < 0

  ) {

    throw new Error('Invalid snapping distance.')

  }

  let best = null

  const seen = new Set()

  for (const [from, edges] of graph.adjacency) {

    for (const to of edges.keys()) {

      const [a, b] = [from, to].sort()

      const key = `${a}:${b}`

      if (seen.has(key)) {
        continue
      }

      seen.add(key)

      const projection = projectOnSegment(

        point,

        graph.nodes.get(a),

        graph.nodes.get(b)

      )

      if (

        !best ||

        projection.distanceMeters <
          best.distanceMeters

      ) {

        best = {

          ...projection,

          from: a,

          to: b,

          edgeKey: key,

          originalPoint: [...point]

        }

      }

    }

  }

  if (

    !best ||

    best.distanceMeters > maxDistance

  ) {

    return null

  }

  return best

}

// ==========================================
// INSERT VIRTUAL NODES
// Original graph remains unchanged
// ==========================================

function insertSnappedNodes(graph, snaps) {

  const nodes = new Map(graph.nodes)

  const adjacency = new Map(

    [...graph.adjacency].map(
      ([id, edges]) => [
        id,
        new Map(edges)
      ]
    )

  )

  const resolvedIds = new Array(snaps.length)

  const groups = new Map()

  const EPSILON = 1e-9

  for (let i = 0; i < snaps.length; i++) {

    const snap = snaps[i]

    if (snap.fraction <= EPSILON) {

      resolvedIds[i] = snap.from

      continue

    }

    if (snap.fraction >= 1 - EPSILON) {

      resolvedIds[i] = snap.to

      continue

    }

    if (!groups.has(snap.edgeKey)) {

      groups.set(snap.edgeKey, [])

    }

    groups.get(snap.edgeKey).push({

      ...snap,

      index: i

    })

  }

  for (const group of groups.values()) {

    group.sort(
      (a, b) => a.fraction - b.fraction
    )

    const from = group[0].from

    const to = group[0].to

    const forward =

      adjacency.get(from).has(to)

    const backward =

      adjacency.get(to).has(from)

    adjacency.get(from).delete(to)

    adjacency.get(to).delete(from)

    const chain = [from]

    let previousFraction = -1

    let previousVirtualId = null

    for (const snap of group) {

      if (

        previousVirtualId !== null &&

        Math.abs(
          snap.fraction - previousFraction
        ) <= EPSILON

      ) {

        resolvedIds[snap.index] =
          previousVirtualId

        continue

      }

      const id = `virtual-${snap.index}`

      nodes.set(id, snap.coordinate)

      adjacency.set(id, new Map())

      chain.push(id)

      resolvedIds[snap.index] = id

      previousVirtualId = id

      previousFraction = snap.fraction

    }

    chain.push(to)

    for (let i = 0; i < chain.length - 1; i++) {

      const a = chain[i]

      const b = chain[i + 1]

      const distance = haversineDistance(

        nodes.get(a),

        nodes.get(b)

      )

      if (forward) {

        adjacency.get(a).set(b, distance)

      }

      if (backward) {

        adjacency.get(b).set(a, distance)

      }

    }

  }

  return {

    graph: {

      nodes,

      adjacency

    },

    resolvedIds

  }

}

// ==========================================
// REGION BOUNDS
// ==========================================

function isInsideBounds(point, bounds) {

  if (!bounds) return true

  return (

    point[0] >= bounds.south &&

    point[0] <= bounds.north &&

    point[1] >= bounds.west &&

    point[1] <= bounds.east

  )

}

// ==========================================
// CALCULATE OFFLINE ROUTE
// ==========================================

export function calculateOfflineRoute(

  graph,

  start,

  end,

  options = {}

) {

  const {

    algorithm = 'astar',

    maxSnapDistance = MAX_SNAP_DISTANCE,

    bounds = null

  } = options

  if (

    !isValidCoordinate(start) ||

    !isValidCoordinate(end)

  ) {

    throw new Error('INVALID_COORDINATES')

  }

  if (bounds && (

    ![

      bounds.south,

      bounds.north,

      bounds.west,

      bounds.east

    ].every(Number.isFinite) ||

    bounds.south > bounds.north ||

    bounds.west > bounds.east

  )) {

    throw new Error('INVALID_REGION_BOUNDS')

  }

  if (

    !isInsideBounds(start, bounds) ||

    !isInsideBounds(end, bounds)

  ) {

    throw new Error('OUTSIDE_OFFLINE_REGION')

  }

  const startSnap = snapToRoad(

    graph,

    start,

    maxSnapDistance

  )

  if (!startSnap) {

    throw new Error('START_TOO_FAR_FROM_ROAD')

  }

  const endSnap = snapToRoad(

    graph,

    end,

    maxSnapDistance

  )

  if (!endSnap) {

    throw new Error('END_TOO_FAR_FROM_ROAD')

  }

  if (

    !isInsideBounds(startSnap.coordinate, bounds) ||

    !isInsideBounds(endSnap.coordinate, bounds)

  ) {

    throw new Error('OUTSIDE_OFFLINE_REGION')

  }

  const augmented = insertSnappedNodes(

    graph,

    [startSnap, endSnap]

  )

  // Restrict route to downloaded region
  // when explicit bounds are supplied.

  if (bounds) {

    for (const [id, coordinate] of augmented.graph.nodes) {

      if (!isInsideBounds(coordinate, bounds)) {

        augmented.graph.nodes.delete(id)

        augmented.graph.adjacency.delete(id)

      }

    }

    for (const edges of augmented.graph.adjacency.values()) {

      for (const id of edges.keys()) {

        if (!augmented.graph.nodes.has(id)) {

          edges.delete(id)

        }

      }

    }

  }

  const [startId, endId] = augmented.resolvedIds

  const result = findShortestPath(

    augmented.graph,

    startId,

    endId,

    algorithm

  )

  if (!result) {

    throw new Error('NO_CONNECTED_ROUTE')

  }

  return {

    ...result,

    startSnap,

    endSnap,

    source: 'offline-osm',

    routing_mode: 'offline',

    distance: result.distanceMeters / 1000,

    distance_meters: result.distanceMeters,

    // No verified terrain or elevation model.

    duration: null,

    elevation_gain: null,

    elevation_loss: null,

    elevation_profile: []

  }

}