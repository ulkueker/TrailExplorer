import {
  MapPin,
  Route,
  Clock,
  Mountain,
  RotateCcw,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Trash2,
  Info
} from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts'

function RoutePlanner({
  start,
  end,
  route,
  loading,
  error,
  onCalculate,
  onStartNavigation,
  onSelectRoute,
  onReset,
  onClose,
  waypoints = [],
  addingWaypoint = false,
  mode = 'automatic',
  profile = 'foot-hiking',
  preference = 'recommended',
  onAddWaypoint,
  onRemoveWaypoint,
  onModeChange,
  onProfileChange,
  onPreferenceChange
}) {

  function formatDuration(seconds) {

    if (!Number.isFinite(seconds)) return '—'

    const minutes = Math.round(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const remaining = minutes % 60

    return hours > 0
      ? `${hours} sa ${remaining} dk`
      : `${remaining} dk`
  }

  function formatDistanceKm(candidate) {

    const distance =
      Number.isFinite(candidate.distance_meters)

        ? candidate.distance_meters / 1000

        : candidate.distance

    if (!Number.isFinite(distance)) {
      return '—'
    }

    return `${distance.toLocaleString('tr-TR', {

      minimumFractionDigits: 2,

      maximumFractionDigits: 3

    })} km`

  }

  function formatPoint(point) {
    return point
      ? `${point[0].toFixed(5)}, ${point[1].toFixed(5)}`
      : 'Haritadan nokta seç'
  }

  function formatElevation(value) {
    return Number.isFinite(value)
      ? `${value} m`
      : '—'
  }

  const hasElevation =
    route?.elevation_profile?.some(
      point => Number.isFinite(point.elevation)
    )

  let instruction =
    'Haritadan başlangıç noktasını seç.'

  if (start && !end) {

    instruction =
      'Şimdi bitiş noktasını seç.'

  } else if (addingWaypoint) {

    instruction =
      'Eklemek istediğin ara noktaya haritada tıkla.'

  } else if (start && end) {

    instruction =
      mode === 'offline'
        ? 'İndirilen yol ağı üzerinden rotanı oluşturabilirsin.'
        : 'Ara noktalar ekleyebilir veya rotanı oluşturabilirsin.'

  }

  return (

    <div className="route-planner">

      <div className="planner-header">

        <h2>
          <Route size={22} />
          Rota Planla
        </h2>

        <button
          type="button"
          className="planner-close"
          onClick={onClose}
          disabled={loading}
          aria-label="Rota planlayıcıyı kapat"
        >
          <X size={20} />
        </button>

      </div>

      <div className="rp-mode-switch">

        <button
          type="button"
          className={mode === 'automatic' ? 'rp-active' : ''}
          disabled={loading}
          aria-pressed={mode === 'automatic'}
          onClick={() => onModeChange('automatic')}
        >
          Otomatik
        </button>

        <button
          type="button"
          className={mode === 'offline' ? 'rp-active' : ''}
          disabled={loading}
          aria-pressed={mode === 'offline'}
          onClick={() => onModeChange('offline')}
        >
          Çevrimdışı
        </button>

        <button
          type="button"
          className={mode === 'manual' ? 'rp-active' : ''}
          disabled={loading}
          aria-pressed={mode === 'manual'}
          onClick={() => onModeChange('manual')}
        >
          Manuel
        </button>

      </div>

      <p className="planner-description">
        {instruction}
      </p>

      <div className="planner-point start-point">

        <MapPin size={22} />

        <div>
          <strong>Başlangıç noktası</strong>
          <p>{formatPoint(start)}</p>
        </div>

      </div>

      {waypoints.map((point, index) => (

        <div
          key={`${index}-${point.join(',')}`}
          className="planner-point rp-waypoint"
        >

          <MapPin size={21} />

          <div className="rp-waypoint-info">

            <strong>Ara nokta {index + 1}</strong>
            <p>{formatPoint(point)}</p>

          </div>

          <button
            type="button"
            className="rp-remove-waypoint"
            disabled={loading}
            onClick={() => onRemoveWaypoint(index)}
            aria-label={`Ara nokta ${index + 1} kaldır`}
          >
            <Trash2 size={17} />
          </button>

        </div>

      ))}

      <button
        type="button"
        className={`rp-add-waypoint ${
          addingWaypoint ? 'rp-selecting' : ''
        }`}
        disabled={
          !start ||
          !end ||
          loading ||
          mode === 'offline' ||
          waypoints.length >= 20
        }
        onClick={onAddWaypoint}
      >

        {addingWaypoint
          ? <X size={17} />
          : <Plus size={17} />}

        {addingWaypoint
          ? 'Nokta seçimini iptal et'
          : `Ara Nokta Ekle (${waypoints.length}/20)`}

      </button>

      <div className="planner-point end-point">

        <MapPin size={22} />

        <div>
          <strong>Bitiş noktası</strong>
          <p>{formatPoint(end)}</p>
        </div>

      </div>

      {mode === 'automatic' ? (

        <div className="rp-options">

          <label htmlFor="rp-profile">
            Yürüyüş profili
          </label>

          <select
            id="rp-profile"
            value={profile}
            disabled={loading}
            onChange={event =>
              onProfileChange(event.target.value)
            }
          >
            <option value="foot-walking">
              Şehir yürüyüşü
            </option>

            <option value="foot-hiking">
              Doğa yürüyüşü
            </option>
          </select>

          <label htmlFor="rp-preference">
            Güzergâh tercihi
          </label>

          <select
            id="rp-preference"
            value={preference}
            disabled={loading}
            onChange={event =>
              onPreferenceChange(event.target.value)
            }
          >
            <option value="recommended">
              Önerilen güzergâh
            </option>

            <option value="shortest">
              En kısa mesafe
            </option>

            <option value="fastest">
              En hızlı güzergâh
            </option>
          </select>

        </div>

      ) : mode === 'offline' ? (

        <div className="rp-manual-note">

          <Info size={20} />

          <span>

            <strong>Yerel A* rota motoru</strong>

            <br />

            İndirilen Gelidonya yol ağı kullanılır.
            İnternet ve API anahtarı gerekmez.

            <br />

            En kısa yol mesafesi hesaplanır.
            Ara nokta, yükselti ve süre tahmini
            henüz desteklenmez.

            <br />

            Yol güvenliği ve güncel erişim
            koşulları garanti edilmez.

          </span>

        </div>

      ) : (

        <div className="rp-manual-note">

          <Info size={20} />

          <span>
            Noktalar doğrudan birleştirilir.
            İnternet bağlantısı gerekmez.
            Yol güvenliği ve yürünebilirlik
            otomatik olarak doğrulanmaz.
          </span>

        </div>

      )}

      <div className="planner-actions">

        <button
          type="button"
          className="calculate-route-button"
          disabled={
            !start ||
            !end ||
            loading ||
            addingWaypoint
          }
          onClick={onCalculate}
        >

          <Route size={18} />

          {loading
            ? 'Hesaplanıyor...'
            : 'Rota Oluştur'}

        </button>

        <button
          type="button"
          className="reset-route-button"
          onClick={onReset}
          disabled={loading}
          title="Noktaları temizle"
        >
          <RotateCcw size={18} />
        </button>

      </div>

      {error && (

        <p
          className="planner-error"
          role="alert"
        >
          {error}
        </p>

      )}

      {route && (

        <div className="planned-route-result">

          {route.routing_mode === 'automatic' && (

            <section className="rp-alternatives">

              <h3>

                {route.routeOptions?.length ?? 1}
                {' '}
                Güzergâh Bulundu

              </h3>

              {route.routeOptions?.length > 1 ? (

                <>

                  <p className="rp-alternative-description">

                    Haritadan veya aşağıdaki
                    seçeneklerden bir rota seç.

                  </p>

                  <div className="rp-alternative-list">

                    {route.routeOptions.map(
                      (candidate, index) => {

                        const selected =
                          route.route_id ===
                          candidate.route_id

                        const name =
                          candidate.is_shortest &&
                          candidate.is_fastest

                            ? 'En kısa ve en hızlı'

                            : candidate.is_shortest

                              ? 'En kısa rota'

                              : candidate.is_fastest

                                ? 'En hızlı rota'

                                : index === 0 &&
                                  candidate.preference === 'recommended'

                                  ? 'Önerilen rota'

                                  : `Güzergâh ${index + 1}`

                        return (

                          <button

                            type="button"

                            key={candidate.route_id}

                            className={`rp-alternative-card ${
                              selected ? 'selected' : ''
                            }`}

                            aria-pressed={selected}

                            disabled={loading}

                            onClick={() =>
                              onSelectRoute(
                                candidate.route_id
                              )
                            }

                          >

                            <span className="rp-route-radio">

                              {selected && <span />}

                            </span>

                            <div className="rp-route-card-info">

                              <strong>{name}</strong>

                              <div className="rp-route-metrics">

                                <span>
                                  <Route size={15} />
                                  {formatDistanceKm(candidate)}
                                </span>

                                <span>
                                  <Clock size={15} />
                                  {formatDuration(candidate.duration)}
                                </span>

                              </div>

                            </div>

                            {candidate.extra_distance_meters > 0 && (

                              <span className="rp-extra-distance">

                                +{candidate.extra_distance_meters} m

                              </span>

                            )}

                          </button>

                        )

                      }
                    )}

                  </div>

                  <div className="rp-alternative-legend">

                    <span>

                      <i className="rp-selected-line" />

                      Seçilen rota

                    </span>

                    <span>

                      <i className="rp-other-line" />

                      Alternatifler

                    </span>

                  </div>

                </>

              ) : (

                <p className="rp-alternative-description">

                  {route.alternativeStatus === 'waypoints'

                    ? 'Ara nokta içeren rotalarda tek güzergâh hesaplanır.'

                    : route.alternativeStatus === 'fallback'

                      ? 'Alternatif rota isteği desteklenmedi. Tek güzergâh gösteriliyor.'

                      : 'Bu istek için tek güzergâh bulundu.'}

                </p>

              )}

            </section>

          )}

          <h3>Seçilen Rota Özeti</h3>

          <div className="rp-result-mode">

            {route.routing_mode === 'manual'
              ? 'Manuel rota'
              : route.routing_mode === 'offline'
                ? 'Çevrimdışı rota · A*'
                : 'Otomatik rota'}

            {' · '}

            {route.waypoint_count ?? waypoints.length}
            {' ara nokta'}

          </div>

          <div className="planner-stats">

            <div className="planner-stat">
              <Route size={20} />
              <span>Mesafe</span>
              <strong>{formatDistanceKm(route)}</strong>
            </div>

            <div className="planner-stat">
              <Clock size={20} />
              <span>Tahmini süre</span>
              <strong>
                {formatDuration(route.duration)}
              </strong>
            </div>

            <div className="planner-stat">
              <ArrowUpRight size={20} />
              <span>Toplam yükseliş</span>
              <strong>
                {formatElevation(route.elevation_gain)}
              </strong>
            </div>

            <div className="planner-stat">
              <ArrowDownRight size={20} />
              <span>Toplam iniş</span>
              <strong>
                {formatElevation(route.elevation_loss)}
              </strong>
            </div>

          </div>

          {route.routing_mode === 'offline' && (

            <>

              <h3>Çevrimdışı Hesaplama</h3>

              <div className="planner-stats">

                <div className="planner-stat">

                  <Route size={20} />

                  <span>Algoritma</span>

                  <strong>A*</strong>

                </div>

                <div className="planner-stat">

                  <Clock size={20} />

                  <span>Arama süresi</span>

                  <strong>
                    {route.executionTimeMs.toFixed(3)} ms
                  </strong>

                </div>

                <div className="planner-stat">

                  <Route size={20} />

                  <span>Ziyaret edilen düğüm</span>

                  <strong>
                    {route.visitedNodes} / {route.graphNodeCount}
                  </strong>

                </div>

                <div className="planner-stat">

                  <MapPin size={20} />

                  <span>Rota düğümü</span>

                  <strong>
                    {route.nodeIds.length}
                  </strong>

                </div>

              </div>

              <div className="rp-manual-note">

                <Info size={20} />

                <span>

                  Başlangıç eşleme uzaklığı:
                  {' '}
                  {route.startSnap.distanceMeters.toFixed(1)} m

                  <br />

                  Bitiş eşleme uzaklığı:
                  {' '}
                  {route.endSnap.distanceMeters.toFixed(1)} m

                  <br />

                  Bu uzaklıklar hesaplanan rota
                  mesafesine dahil değildir.

                </span>

              </div>

            </>

          )}

          {hasElevation && (

            <>

              <h3 className="elevation-title">
                <Mountain size={18} />
                Yükselti Profili
              </h3>

              <div className="elevation-chart">

                <ResponsiveContainer
                  width="100%"
                  height={180}
                >

                  <AreaChart data={route.elevation_profile}>

                    <XAxis
                      dataKey="index"
                      hide
                    />

                    <YAxis
                      width={40}
                      fontSize={11}
                      unit=" m"
                    />

                    <Tooltip
                      labelFormatter={value =>
                        `Nokta ${Number(value) + 1}`
                      }
                      formatter={value => [
                        `${value} m`,
                        'Rakım'
                      ]}
                    />

                    <Area
                      type="linear"
                      dataKey="elevation"
                      stroke="#16834b"
                      fill="#bbf7d0"
                      strokeWidth={2}
                      connectNulls={false}
                    />

                  </AreaChart>

                </ResponsiveContainer>

              </div>

            </>

          )}

          {['automatic', 'offline'].includes(
            route.routing_mode
          ) && (

            <button
              type="button"
              className="voice-test-button"
              style={{ marginTop: 15 }}
              disabled={loading}
              onClick={onStartNavigation}
            >

              <Route size={19} />

              Navigasyonu Başlat

            </button>

          )}

          <p className="planner-source">

            {route.routing_mode === 'manual'
              ? 'Mesafe: Seçilen noktalar arasındaki doğrusal coğrafi mesafelerin toplamı. Süre ve yükselti hesaplanmadı.'
              : route.routing_mode === 'offline'
                ? 'Rota verileri: İndirilen OpenStreetMap yol ağı. Hesaplama cihaz üzerinde A* algoritmasıyla gerçekleştirildi.'
                : 'Rota verileri: OpenRouteService'}

          </p>

        </div>

      )}

    </div>

  )

}

export default RoutePlanner