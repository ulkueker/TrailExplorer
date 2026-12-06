
import {
  Navigation,
  X,
  Route,
  Footprints,
  Flag,
  MapPin,
  MoveHorizontal,
  Satellite,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Info,
  Pause,
  Play,
  Square,
  Mountain,
  Clock
} from 'lucide-react'
import { formatRouteDistance } from '../utils/routeUtils.js'
import VoiceNavigation from './VoiceNavigation.jsx'

// ==========================================
// TRAILEXPLORER - ROUTE FOLLOWER
// ==========================================

export default function RouteFollower({
  trail,
  following,
  gpsError,
  walkedDistance,
  isRecording = false,
  isPaused = false,
  elapsedTime = '00:00:00',
  onStart,
  onPause,
  onResume,
  onFinish,
  onClose,
  simulation = null,
  onStartSimulation
}) {

  if (!trail || !following) {
    return null
  }

  const {
    status,
    formattedStats,
    gpsAccuracy,
    dynamicThreshold,
    hasValidRoute,
    isOffRoute,
    isNearFinish
  } = following

  const progressPercentage = Math.max(
    0,
    Math.min(
      100,
      formattedStats?.progressPercentage ?? 0
    )
  )

  // ========================================
  // DURUM MESAJI
  // ========================================

  const statusType = gpsError ? 'warning' : isPaused
    ? 'waiting'
    : status?.type ?? 'waiting'

  const statusMessage = gpsError ?? (isPaused
    ? 'Rota takibi duraklatıldı.'
    : status?.message ?? 'GPS konumu bekleniyor...')

  const StatusIcon =
    statusType === 'warning' ||
    statusType === 'error'
      ? AlertTriangle
      : statusType === 'success' ||
        statusType === 'finish'
        ? CheckCircle2
        : Info

  // ========================================
  // ROTA İSTATİSTİKLERİ
  // ========================================

  const statistics = [
    {
      label: 'Toplam rota',
      value: formattedStats?.totalDistance ?? '—',
      icon: Route
    },
    {
      label: 'Rota üzerindeki ilerleme',
      value: formattedStats?.completedDistance ?? '—',
      icon: Footprints
    },
    {
      label: simulation?.active
        ? 'Simülasyonda ilerlenen mesafe'
        : 'GPS ile yürüdüğün mesafe',
      value: formatRouteDistance(walkedDistance),
      icon: Footprints
    },
    {
      label: 'Kalan mesafe',
      value: formattedStats?.remainingDistance ?? '—',
      icon: Flag
    },
    {
      label: 'Rotadan sapma',
      value: formattedStats?.deviationDistance ?? '—',
      icon: MoveHorizontal,
      warning: isOffRoute
    },
    {
      label: 'Başlangıca uzaklık',
      value: formattedStats?.distanceToStart ?? '—',
      icon: MapPin
    },
    {
      label: 'Bitişe uzaklık',
      value: formattedStats?.distanceToFinish ?? '—',
      icon: Flag
    },
    {
      label: 'GPS doğruluğu',
      value: Number.isFinite(gpsAccuracy)
        ? `±${Math.round(gpsAccuracy)} m`
        : '—',
      icon: Satellite
    },
    {
      label: 'Sapma toleransı',
      value: Number.isFinite(dynamicThreshold)
        ? `${Math.round(dynamicThreshold)} m`
        : '—',
      icon: ShieldCheck
    }
  ]

  // ========================================
  // KULLANICI ARAYÜZÜ
  // ========================================

  return (

    <div className="route-follower">

      {/* PANEL BAŞLIĞI */}

      <div className="follower-header">

        <div className="follower-header-title">

          <Navigation size={25} />

          <div>
            <h2>Rota Takibi</h2>
            <span>
              TrailExplorer Route Navigation
            </span>
          </div>

        </div>

        <button
          type="button"
          className="follower-close-button"
          onClick={onClose}
          aria-label="Rota takip panelini kapat"
        >
          <X size={20} />
        </button>

      </div>

      {/* ROTA FOTOĞRAFI */}

      <div className="follower-image">

        {trail.image ? (

          <img
            src={trail.image}
            alt={trail.name}
          />

        ) : (

          <div className="follower-image-placeholder">
            <Mountain size={38} />
            <span>Rota fotoğrafı bulunmuyor</span>
          </div>

        )}

      </div>

      {/* ROTA BİLGİLERİ */}

      <div className="follower-trail-info">

        <h3>{trail.name}</h3>

        <div className="follower-location">

          <MapPin size={16} />

          <span>
            {trail.location || 'Konum belirtilmedi'}
          </span>

        </div>

        {trail.display_name && (

          <p className="follower-publisher">
            Yayınlayan: {trail.display_name}
          </p>

        )}

      </div>

      {/* GPS VE ROTA DURUMU */}

      <div
        className={`follower-status ${statusType}`}
        role="status"
      >

        <StatusIcon size={19} />

        <span>{statusMessage}</span>

      </div>

      {/* SESLİ NAVİGASYON */}

      <VoiceNavigation
        key={simulation?.active ? 'simulation' : 'real'}

        following={following}

        gpsError={gpsError}

        isRecording={isRecording}

        isPaused={isPaused}

      />

      {/* GPS SIMULATION - DEVELOPMENT ONLY */}

      {simulation?.available && (

        <section className="voice-navigation">

          <div className="voice-navigation-header">

            <Satellite size={23} />

            <div className="voice-navigation-title">

              <strong>GPS Test Simülatörü</strong>

              <span>Geliştirici modu</span>

            </div>

          </div>

          <div className="voice-engine-info">

            Sanal GPS doğruluğu: ±5 m

            <br />

            Yürüyüş hızı: 5 km/sa

            <br />

            Tespit edilen dönüş:
            {' '}
            {simulation.turnCount}

          </div>

          {!simulation.active ? (

            <button
              type="button"
              className="voice-test-button"
              onClick={onStartSimulation}
              disabled={!hasValidRoute}
            >

              <Play size={17} />

              Simülasyonu Başlat

            </button>

          ) : (

            <>

              <div className="voice-navigation-status">

                <strong>TEST MODU AKTİF</strong>

                <p>

                  {simulation.offRoute

                    ? 'Rotadan sapma simüle ediliyor.'

                    : simulation.auto

                      ? 'Otomatik sanal yürüyüş.'

                      : 'Otomatik hareket durduruldu.'}

                </p>

                <p>

                  Sanal rota konumu:
                  {' '}
                  {formatRouteDistance(simulation.distance)}

                </p>

                <p>

                  Sanal konumlar kaydedilmez.

                </p>

              </div>

              <button
                type="button"
                className="voice-test-button"
                onClick={simulation.toggleAuto}
                disabled={
                  simulation.distance >=
                    simulation.totalDistance
                }
              >

                {simulation.auto
                  ? <Pause size={17} />
                  : <Play size={17} />}

                {simulation.auto
                  ? 'Otomatik İlerlemeyi Durdur'
                  : 'Otomatik İlerle'}

              </button>

              <button
                type="button"
                className="voice-test-button"
                style={{ marginTop: 8 }}
                onClick={simulation.step}
                disabled={
                  simulation.distance >=
                    simulation.totalDistance
                }
              >

                <Footprints size={17} />

                10 Metre İlerle

              </button>

              <button
                type="button"
                className="voice-test-button"
                style={{ marginTop: 8 }}
                onClick={simulation.toggleOffRoute}
              >

                <AlertTriangle size={17} />

                {simulation.offRoute
                  ? 'Rotaya Geri Dön'
                  : 'Rotadan Sap'}

              </button>

              <button
                type="button"
                className="voice-test-button"
                style={{
                  marginTop: 8,
                  color: '#b91c1c',
                  background: '#fef2f2',
                  borderColor: '#fecaca'
                }}
                onClick={simulation.stop}
              >

                <Square size={17} />

                Simülasyonu Bitir

              </button>

            </>

          )}

        </section>

      )}

      {/* AKTİF YÜRÜYÜŞ SÜRESİ */}

      {(isRecording || isPaused) && (

        <div className="follower-timer">

          <Clock size={22} />

          <span>Aktif yürüyüş süresi</span>

          <strong>{elapsedTime}</strong>

        </div>

      )}

      {/* ROTA İLERLEME YÜZDESİ */}

      <div className="follower-progress-card">

        <span>Rota ilerlemesi</span>

        <strong className="follower-percentage">
          {following.progress ? `%${progressPercentage}` : '—'}
        </strong>

        <div
          className="follower-progress-track"
          role="progressbar"
          aria-label="Rota ilerlemesi"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={following.progress ? progressPercentage : undefined}
        >

          <div
            className="follower-progress-fill"
            style={{
              width: `${progressPercentage}%`
            }}
          />

        </div>

        <div className="follower-progress-labels">
          <span>Başlangıç</span>
          <span>Bitiş</span>
        </div>

      </div>

      {/* ROTA İSTATİSTİKLERİ */}

      <div className="follower-stats-grid">

        {statistics.map(stat => {

          const Icon = stat.icon

          return (

            <div
              key={stat.label}
              className={
                `follower-stat-card ${
                  stat.warning ? 'warning' : ''
                }`
              }
            >

              <Icon size={19} />

              <span>{stat.label}</span>

              <strong>{stat.value}</strong>

            </div>

          )

        })}

      </div>

      {/* ROTA SAPMA UYARISI */}

      {isOffRoute && !isPaused && (

        <div className="follower-deviation-warning">

          <AlertTriangle size={22} />

          <div>

            <strong>Rotadan uzaklaştın!</strong>

            <p>
              Çevreni kontrol et ve güvenli bir
              güzergâh kullanarak referans rotaya dön.
            </p>

          </div>

        </div>

      )}

      {/* BİTİŞ NOKTASI */}

      {isNearFinish && !isPaused && (

        <div className="follower-finish-message">

          <CheckCircle2 size={22} />

          <div>

            <strong>
              Bitiş noktasına yaklaştın!
            </strong>

            <p>
              Yürüyüşünü bitirebilir ve kendi
              güzergâhını kaydedebilirsin.
            </p>

          </div>

        </div>

      )}

      {/* HARİTA RENKLERİ */}

      <div className="follower-map-legend">

        <h4>Harita göstergeleri</h4>

        <div>

          <span className="legend-line reference" />

          Referans rota

        </div>

        <div>

          <span className="legend-line recorded" />

          Yürüdüğün güzergâh

        </div>

        <div>

          <span className="legend-dot current" />

          Anlık GPS konumun

        </div>

        <div>

          <span className="legend-dot start" />

          Başlangıç noktası

        </div>

        <div>

          <span className="legend-dot finish" />

          Bitiş noktası

        </div>

      </div>

      {/* BİLGİLENDİRME */}

      <div className="follower-info">

        <Info size={19} />

        <span>
          Yürüdüğün güzergâh GPS ile kaydedilecektir.
          Rota takibi tamamlandığında kendi yürüyüşünü
          toplulukla paylaşabilirsin.
        </span>

      </div>

      {/* KONTROL BUTONLARI */}

      <div
        className="follower-actions"
        style={
          simulation?.active
            ? { display: 'none' }
            : undefined
        }
      >

        {!isRecording && !isPaused && (

          <button
            type="button"
            className="follower-button start"
            onClick={onStart}
            disabled={!hasValidRoute}
          >

            <Navigation size={19} />

            Takibi Başlat

          </button>

        )}

        {isRecording && !isPaused && (

          <>

            <button
              type="button"
              className="follower-button pause"
              onClick={onPause}
            >

              <Pause size={18} />

              Duraklat

            </button>

            <button
              type="button"
              className="follower-button finish"
              onClick={onFinish}
            >

              <Square size={18} />

              Bitir

            </button>

          </>

        )}

        {isPaused && (

          <>

            <button
              type="button"
              className="follower-button start"
              onClick={onResume}
            >

              <Play size={18} />

              Devam Et

            </button>

            <button
              type="button"
              className="follower-button finish"
              onClick={onFinish}
            >

              <Square size={18} />

              Bitir

            </button>

          </>

        )}

      </div>

    </div>

  )
}
