
import { useState } from 'react'

import {
  Footprints,
  Play,
  Pause,
  Square,
  Save,
  Trash2,
  X,
  Route,
  Clock,
  Gauge,
  Timer,
  Mountain,
  ArrowUpRight,
  ArrowDownRight,
  MapPin,
  Satellite,
  AlertCircle
} from 'lucide-react'

import {
  formatDistance,
  formatDuration,
  formatPace
} from '../utils/geoUtils.js'

export default function ActivityRecorder({
  tracking,
  onSave,
  onClose,
  saving = false,
  saveError = null
}) {
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [difficulty, setDifficulty] = useState('Orta')
  const [category, setCategory] = useState('Doğa Yürüyüşü')
  const [formError, setFormError] = useState(null)

  const {
    status,
    statistics,
    accuracy,
    error,
    isRecording,
    isPaused,
    isFinished,
    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    resetTracking
  } = tracking

  const statusLabels = {
    idle: 'GPS bağlantısı bekleniyor',
    recording: 'Yürüyüş kaydı aktif',
    paused: 'Yürüyüş duraklatıldı',
    finished: 'Yürüyüş tamamlandı'
  }

  function formatElevation(value) {
    return Number.isFinite(value)
      ? `${Math.round(value)} m`
      : '— m'
  }

  function handleClose() {
    if (saving) return

    if (status !== 'idle') {
      const confirmed = window.confirm(
        'Kaydedilmemiş yürüyüş verileri silinecek. Devam etmek istiyor musunuz?'
      )

      if (!confirmed) return

      resetTracking()
    }

    onClose()
  }

  function handleReset() {
    const confirmed = window.confirm(
      'Bu yürüyüş kaydını silmek istediğinizden emin misiniz?'
    )

    if (!confirmed) return

    resetTracking()

    setName('')
    setLocation('')
    setDescription('')
    setDifficulty('Orta')
    setCategory('Doğa Yürüyüşü')
    setFormError(null)
  }

  async function handleSave(event) {
    event.preventDefault()

    if (saving || !isFinished) return

    setFormError(null)

    if (!name.trim()) {
      setFormError('Lütfen rota adını girin.')
      return
    }

    if (!location.trim()) {
      setFormError('Lütfen rota konumunu girin.')
      return
    }

    if (
      statistics.pointCount < 2 ||
      statistics.distance <= 0
    ) {
      setFormError(
        'Rotayı kaydetmek için yeterli GPS verisi bulunmuyor.'
      )
      return
    }

    try {
      await onSave({
        name: name.trim(),
        location: location.trim(),
        description: description.trim(),
        difficulty,
        category,

        distance: Number(
          statistics.distanceKm.toFixed(2)
        ),

        duration: statistics.duration,
        elevation_gain: statistics.elevationGain,
        max_elevation: statistics.maxElevation,

        coordinates: tracking.databaseCoordinates
      })

    } catch (saveException) {
      setFormError(
        saveException.message ||
        'Yürüyüş kaydedilemedi.'
      )
    }
  }

  const statItems = [
    {
      icon: Route,
      label: 'Mesafe',
      value: `${formatDistance(
        statistics.distance
      )} km`
    },
    {
      icon: Gauge,
      label: 'Ortalama hız',
      value: `${statistics.averageSpeed.toFixed(2)} km/sa`
    },
    {
      icon: Timer,
      label: 'Ortalama tempo',
      value: `${formatPace(statistics.pace)} dk/km`
    },
    {
      icon: ArrowUpRight,
      label: 'Toplam yükseliş',
      value: formatElevation(
        statistics.elevationGain
      )
    },
    {
      icon: ArrowDownRight,
      label: 'Toplam iniş',
      value: formatElevation(
        statistics.elevationLoss
      )
    },
    {
      icon: Mountain,
      label: 'Maksimum rakım',
      value: formatElevation(
        statistics.maxElevation
      )
    },
    {
      icon: MapPin,
      label: 'GPS noktaları',
      value: statistics.pointCount
    },
    {
      icon: Satellite,
      label: 'GPS doğruluğu',
      value: Number.isFinite(accuracy)
        ? `±${Math.round(accuracy)} m`
        : 'Bekleniyor'
    }
  ]

  return (
    <section className="activity-recorder">

      {/* Panel başlığı */}

      <div className="activity-header">
        <div className="activity-heading">
          <Footprints size={26} />

          <div>
            <h2>Yürüyüş Kaydı</h2>
            <p>TrailExplorer Activity Tracker</p>
          </div>
        </div>

        <button
          type="button"
          className="activity-close-button"
          onClick={handleClose}
          disabled={saving}
          aria-label="Paneli kapat"
        >
          <X size={20} />
        </button>
      </div>

      {/* GPS durumu */}

      <div className={`activity-status ${status}`}>
        <Satellite size={17} />

        <span>
          {statusLabels[status]}
        </span>

        {isRecording && (
          <span className="recording-dot" />
        )}
      </div>

      {/* Hata mesajları */}

      {error && (
        <div className="activity-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Aktivite süresi */}

      <div className="activity-timer">
        <Clock size={22} />

        <span>Aktif yürüyüş süresi</span>

        <strong>
          {formatDuration(statistics.duration)}
        </strong>
      </div>

      {/* İstatistikler */}

      <div className="activity-stats-grid">
        {statItems.map(item => {
          const Icon = item.icon

          return (
            <div
              className="activity-stat-card"
              key={item.label}
            >
              <Icon size={19} />

              <span>{item.label}</span>

              <strong>{item.value}</strong>
            </div>
          )
        })}
      </div>

      {/* Başlat */}

      {status === 'idle' && (
        <button
          type="button"
          className="activity-button primary"
          onClick={startTracking}
        >
          <Play size={18} />
          Yürüyüşü Başlat
        </button>
      )}

      {/* Duraklat ve bitir */}

      {isRecording && (
        <div className="activity-actions">
          <button
            type="button"
            className="activity-button secondary"
            onClick={pauseTracking}
          >
            <Pause size={18} />
            Duraklat
          </button>

          <button
            type="button"
            className="activity-button danger"
            onClick={stopTracking}
          >
            <Square size={17} />
            Bitir
          </button>
        </div>
      )}

      {/* Devam et */}

      {isPaused && (
        <div className="activity-actions">
          <button
            type="button"
            className="activity-button primary"
            onClick={resumeTracking}
          >
            <Play size={18} />
            Devam Et
          </button>

          <button
            type="button"
            className="activity-button danger"
            onClick={stopTracking}
          >
            <Square size={17} />
            Bitir
          </button>
        </div>
      )}

      {/* Yürüyüş kayıt formu */}

      {isFinished && (
        <form
          className="activity-save-form"
          onSubmit={handleSave}
        >
          <h3>Yürüyüşünü Kaydet</h3>

          <p>
            Rotanı yayınlayarak diğer yürüyüşçülerin
            keşfetmesini sağlayabilirsin.
          </p>

          <label htmlFor="activity-name">
            Rota adı
          </label>

          <input
            id="activity-name"
            type="text"
            placeholder="Örn. Korsan Koyu – Gelidonya Feneri"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={120}
            required
          />

          <label htmlFor="activity-location">
            Konum
          </label>

          <input
            id="activity-location"
            type="text"
            placeholder="Örn. Kumluca, Antalya"
            value={location}
            onChange={event => setLocation(event.target.value)}
            required
          />

          <label htmlFor="activity-category">
            Kategori
          </label>

          <select
            id="activity-category"
            value={category}
            onChange={event => setCategory(event.target.value)}
          >
            <option>Doğa Yürüyüşü</option>
            <option>Trekking</option>
            <option>Doğa ve Kültür</option>
            <option>Kültür Yürüyüşü</option>
            <option>Dağ Yürüyüşü</option>
          </select>

          <label htmlFor="activity-difficulty">
            Zorluk seviyesi
          </label>

          <select
            id="activity-difficulty"
            value={difficulty}
            onChange={event => setDifficulty(event.target.value)}
          >
            <option>Kolay</option>
            <option>Orta</option>
            <option>Zor</option>
          </select>

          <label htmlFor="activity-description">
            Yürüyüş açıklaması
          </label>

          <textarea
            id="activity-description"
            rows={4}
            placeholder="Yürüyüş deneyimini ve rota hakkında önerilerini yaz..."
            value={description}
            onChange={event => setDescription(event.target.value)}
          />

          <div className="activity-public-notice">
            <AlertCircle size={18} />

            <span>
              Kaydedilen rota ve GPS güzergâhı diğer
              kullanıcılar tarafından görüntülenebilir.
            </span>
          </div>

          {(formError || saveError) && (
            <div className="activity-error">
              <AlertCircle size={18} />

              <span>
                {formError || saveError}
              </span>
            </div>
          )}

          <button
            type="submit"
            className="activity-button primary"
            disabled={
              saving ||
              statistics.pointCount < 2 ||
              statistics.distance <= 0
            }
          >
            <Save size={18} />

            {saving
              ? 'Kaydediliyor...'
              : 'Kaydet ve Yayınla'}
          </button>

          <button
            type="button"
            className="activity-button outline-danger"
            onClick={handleReset}
            disabled={saving}
          >
            <Trash2 size={18} />
            Kaydı Sil
          </button>
        </form>
      )}
    </section>
  )
}
