
import { useMemo } from 'react'

import {
  X,
  Mountain,
  MapPin,
  Route,
  Clock,
  TrendingUp,
  TrendingDown,
  Gauge,
  Timer,
  Footprints,
  Layers,
  CalendarDays,
  User,
  Users,
  Compass,
  Heart,
  Download,
  Share2,
  Info,
  Navigation,
  Flag,
  Activity,
  Tag
} from 'lucide-react'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts'

import {
  getTrailDetails,
  formatTrailDistance,
  formatTrailElevation,
  formatTrailSpeed,
  formatTrailPace,
  formatTrailCoordinates
} from '../utils/trailDetailUtils.js'

// ==========================================
// TRAILEXPLORER - TRAIL DETAILS
// ==========================================

export default function TrailDetails({
  trail,
  isFavorite = false,
  onToggleFavorite,
  onFollow,
  onExport,
  onShare,
  onClose
}) {

  // ========================================
  // ROTA İSTATİSTİKLERİ
  // ========================================

  const details = useMemo(
    () => getTrailDetails(trail),
    [trail]
  )

  // ========================================
  // GRAFİK PERFORMANSI
  // ========================================

  const chartData = useMemo(() => {

    const profile =
      details?.elevationProfile ?? []

    const step = Math.max(
      1,
      Math.ceil(profile.length / 1500)
    )

    return profile.filter(
      (point, index) =>
        index === 0 ||
        index === profile.length - 1 ||
        index % step === 0 ||
        point.elevation === null ||
        point.isGap ||
        profile[index - 1]?.elevation === null ||
        profile[index + 1]?.elevation === null ||
        profile[index - 1]?.isGap ||
        profile[index + 1]?.isGap
    )

  }, [details])

  if (!trail || !details) {
    return null
  }

  // ========================================
  // İSTATİSTİK KARTLARI
  // ========================================

  const stats = [
    {
      label: 'Toplam mesafe',
      value: formatTrailDistance(
        details.distanceKm
      ),
      icon: Route
    },
    {
      label: details.durationType,
      value: details.durationLabel,
      icon: Clock
    },
    {
      label: 'Toplam yükseliş',
      value: formatTrailElevation(
        details.elevationGain
      ),
      icon: TrendingUp
    },
    {
      label: 'Toplam iniş',
      value: formatTrailElevation(
        details.elevationLoss
      ),
      icon: TrendingDown
    },
    {
      label: 'Maksimum rakım',
      value: formatTrailElevation(
        details.maxElevation
      ),
      icon: Mountain
    },
    {
      label: 'Minimum rakım',
      value: formatTrailElevation(
        details.minElevation
      ),
      icon: Mountain
    },
    {
      label: 'Ortalama hız',
      value: formatTrailSpeed(
        details.averageSpeed
      ),
      icon: Gauge
    },
    {
      label: 'Ortalama tempo',
      value: formatTrailPace(
        details.pace
      ),
      icon: Timer
    },
    {
      label: 'GPS noktası',
      value: details.pointCount.toLocaleString(
        'tr-TR'
      ),
      icon: MapPin
    },
    {
      label: 'GPS segmenti',
      value: details.segmentCount,
      icon: Layers
    },
    {
      label: 'Zorluk seviyesi',
      value: details.difficulty,
      icon: Activity
    },
    {
      label: 'Kategori',
      value: details.category,
      icon: Tag
    }
  ]

  // ========================================
  // ROTA İŞLEM KONTROLLERİ
  // ========================================

  const canFollow =
    details.segmentCount === 1 &&
    details.pointCount >= 2 &&
    details.distanceKm > 0 &&
    typeof onFollow === 'function'

  const canExport =
    trail.isCommunityTrail &&
    details.pointCount >= 2 &&
    typeof onExport === 'function'

  // ========================================
  // KULLANICI ARAYÜZÜ
  // ========================================

  return (

    <div className="trail-details">

      {/* PANEL BAŞLIĞI */}

      <div className="td-header">

        <div className="td-header-title">

          <Compass size={25} />

          <div>

            <h2>Rota Detayları</h2>

            <span>
              TrailExplorer Trail Details
            </span>

          </div>

        </div>

        <button
          type="button"
          className="td-close-button"
          onClick={onClose}
          aria-label="Rota detaylarını kapat"
        >
          <X size={20} />
        </button>

      </div>

      {/* ROTA FOTOĞRAFI */}

      <div className="td-cover">

        {trail.image ? (

          <img
            src={trail.image}
            alt={trail.name}
            className="td-cover-image"
          />

        ) : (

          <div className="td-cover-placeholder">

            <Mountain size={48} />

            <span>
              Rota fotoğrafı bulunmuyor
            </span>

          </div>

        )}

        {/* FAVORİ BUTONU */}

        <button
          type="button"
          className={`td-favorite-button ${
            isFavorite ? 'favorited' : ''
          }`}
          onClick={() =>
            onToggleFavorite?.(trail.id)
          }
          disabled={
            typeof onToggleFavorite !== 'function'
          }
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? 'Favorilerden kaldır'
              : 'Favorilere ekle'
          }
        >

          <Heart
            size={22}
            fill={
              isFavorite
                ? '#ef4444'
                : 'none'
            }
          />

        </button>

      </div>

      {/* ROTA KAYNAĞI */}

      <div className="td-source-row">

        <span className="td-source">

          {trail.isCommunityTrail
            ? <Users size={15} />
            : <Compass size={15} />}

          {details.sourceLabel}

        </span>

        <span
          className={`difficulty ${details.difficulty}`}
        >
          {details.difficulty}
        </span>

      </div>

      {/* ROTA ADI VE KONUM */}

      <div className="td-title-section">

        <h1>{trail.name}</h1>

        <div className="td-location">

          <MapPin size={17} />

          {details.location}

        </div>

      </div>

      {/* ROTAYI YAYINLAYAN */}

      <div className="td-author-card">

        <div className="td-author-avatar">

          <User size={24} />

        </div>

        <div className="td-author-info">

          <strong>{details.author}</strong>

          <span>

            {trail.isCommunityTrail
              ? 'Rotayı yayınlayan kullanıcı'
              : 'Örnek rota sağlayıcısı'}

          </span>

        </div>

      </div>

      {/* YAYINLANMA TARİHİ */}

      {details.publishedDate !== '—' && (

        <div className="td-published-date">

          <CalendarDays size={17} />

          <span>
            Yayınlanma: {details.publishedDate}
          </span>

        </div>

      )}

      {/* REFERANS ROTA */}

      {trail.source_trail_id != null && (

        <div className="td-notice">

          <Route size={18} />

          <span>
            Bu yürüyüş, #{trail.source_trail_id}
            numaralı referans rota takip
            edilerek oluşturulmuştur.
          </span>

        </div>

      )}

      {/* İSTATİSTİKLER */}

      <h3 className="td-section-title">

        <Activity size={19} />

        Rota İstatistikleri

      </h3>

      <div className="td-stats-grid">

        {stats.map(stat => {

          const Icon = stat.icon

          return (

            <div
              className="td-stat-card"
              key={stat.label}
            >

              <Icon size={20} />

              <span>{stat.label}</span>

              <strong>{stat.value}</strong>

            </div>

          )
        })}

      </div>

      {/* YÜKSELTİ GRAFİĞİ */}

      <h3 className="td-section-title">

        <TrendingUp size={19} />

        Yükselti Profili

      </h3>

      {details.hasElevation ? (

        <div className="td-chart-card">

          <ResponsiveContainer
            width="100%"
            height={220}
          >

            <LineChart
              data={chartData}
              margin={{
                top: 12,
                right: 12,
                bottom: 12,
                left: 0
              }}
            >

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
              />

              <XAxis
                dataKey="distance"
                type="number"
                domain={[0, 'dataMax']}
                tick={{ fontSize: 10 }}
                tickFormatter={value =>
                  Number(value).toFixed(2)
                }
              />

              <YAxis
                width={48}
                domain={['auto', 'auto']}
                tick={{ fontSize: 10 }}
                tickFormatter={value =>
                  `${value} m`
                }
              />

              <Tooltip
                labelFormatter={value =>
                  `Mesafe: ${Number(value).toFixed(2)} km`
                }
                formatter={value => [
                  `${value} m`,
                  'Rakım'
                ]}
              />

              <Line
                type="linear"
                dataKey="elevation"
                stroke="#166534"
                strokeWidth={2.5}
                dot={
                  chartData.length <= 30
                    ? { r: 3 }
                    : false
                }
                activeDot={{ r: 5 }}
                connectNulls={false}
                isAnimationActive={false}
              />

            </LineChart>

          </ResponsiveContainer>

          <p className="td-chart-caption">
            Mesafe (km) / Rakım (m)
          </p>

        </div>

      ) : (

        <div className="td-notice">

          <Info size={18} />

          <span>
            Bu rota için yükselti profili
            oluşturacak rakım verisi bulunmuyor.
          </span>

        </div>

      )}

      {/* ÇOK SEGMENTLİ ROTA UYARISI */}

      {details.segmentCount > 1 && (

        <div className="td-warning">

          <Layers size={19} />

          <span>
            Bu rota {details.segmentCount}
            {' '}ayrı GPS segmenti içeriyor.
            Segmentler arasındaki kesintiler
            mesafe ve yükseliş hesaplarına
            dahil edilmez.
          </span>

        </div>

      )}

      {/* ROTA AÇIKLAMASI */}

      <h3 className="td-section-title">

        <Info size={19} />

        Rota Hakkında

      </h3>

      <div className="td-description">

        {details.description}

      </div>

      {/* GPS KOORDİNATLARI */}

      <h3 className="td-section-title">

        <MapPin size={19} />

        GPS Koordinatları

      </h3>

      <div className="td-coordinate-card">

        <div className="td-coordinate-row">

          <div className="td-start-icon">

            <Flag size={19} />

          </div>

          <div>

            <span>Başlangıç noktası</span>

            <strong>
              {formatTrailCoordinates(
                details.startPoint
              )}
            </strong>

          </div>

        </div>

        <div className="td-coordinate-row">

          <div className="td-end-icon">

            <Flag size={19} />

          </div>

          <div>

            <span>Bitiş noktası</span>

            <strong>
              {formatTrailCoordinates(
                details.endPoint
              )}
            </strong>

          </div>

        </div>

      </div>

      {/* EKSİK SÜRE BİLGİSİ */}

      {!Number.isFinite(
        details.durationSeconds
      ) &&
        details.durationLabel === '—' && (

          <div className="td-notice">

            <Clock size={18} />

            <span>
              Bu rota için kayıt süresi
              bulunmuyor. Ortalama hız ve
              tempo hesaplanamadı.
            </span>

          </div>

      )}

      {/* ÖRNEK ROTA UYARISI */}

      {!trail.isCommunityTrail && (

        <div className="td-warning">

          <Info size={19} />

          <span>
            Bu rota örnek amaçlıdır.
            Koordinatları gerçek navigasyon
            için doğrulanmamıştır.
          </span>

        </div>

      )}

      {/* ROTA İŞLEMLERİ */}

      <h3 className="td-section-title">

        <Navigation size={19} />

        Rota İşlemleri

      </h3>

      <div className="td-actions">

        <button
          type="button"
          className="td-primary-button"
          disabled={!canFollow}
          onClick={() => onFollow?.(trail)}
          title={
            details.segmentCount > 1
              ? 'Çok segmentli rota takibi henüz desteklenmiyor.'
              : 'Rotayı takip et'
          }
        >

          <Footprints size={20} />

          Bu Rotayı Takip Et

        </button>

        <div className="td-secondary-actions">

          <button
            type="button"
            className="td-secondary-button"
            disabled={!canExport}
            onClick={() => onExport?.(trail)}
          >

            <Download size={18} />

            GPX İndir

          </button>

          <button
            type="button"
            className="td-secondary-button"
            disabled={
              typeof onShare !== 'function'
            }
            onClick={() => onShare?.(trail)}
          >

            <Share2 size={18} />

            Rotayı Paylaş

          </button>

        </div>

      </div>

    </div>
  )
}
