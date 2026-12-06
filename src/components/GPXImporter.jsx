
import { useState, useRef } from 'react'

import {
  UploadCloud,
  FileUp,
  FileCheck,
  X,
  Route,
  Clock,
  Mountain,
  TrendingUp,
  TrendingDown,
  MapPin,
  Gauge,
  Layers,
  AlertTriangle,
  Info,
  Save,
  Loader2,
  Trash2,
  CheckCircle2
} from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer
} from 'recharts'

import {
  readGPXFile
} from '../utils/gpxUtils.js'

import {
  formatDuration
} from '../utils/geoUtils.js'

// ==========================================
// TRAILEXPLORER - GPX IMPORTER
// ==========================================

const INITIAL_FORM = {
  name: '',
  location: '',
  category: 'Doğa Yürüyüşü',
  difficulty: 'Orta',
  description: ''
}

// ==========================================
// YARDIMCI FONKSİYONLAR
// ==========================================

function formatFileSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(
    bytes / (1024 * 1024)
  ).toFixed(2)} MB`
}

function formatElevation(value) {
  return Number.isFinite(value)
    ? `${Math.round(value)} m`
    : '—'
}

function formatDistance(value) {
  return Number.isFinite(value)
    ? `${value.toFixed(2)} km`
    : '—'
}

// ==========================================
// GPX IMPORTER BİLEŞENİ
// ==========================================

export default function GPXImporter({
  onPreview,
  onSave,
  onClose
}) {

  // ========================================
  // STATE DEĞİŞKENLERİ
  // ========================================

  const fileInputRef = useRef(null)
  const readingRef = useRef(false)

  const [gpxData, setGpxData] =
    useState(null)

  const [form, setForm] =
    useState({ ...INITIAL_FORM })

  const [isDragging, setIsDragging] =
    useState(false)

  const [isReading, setIsReading] =
    useState(false)

  const [isSaving, setIsSaving] =
    useState(false)

  const [error, setError] =
    useState('')

  const busy = isReading || isSaving

  // ========================================
  // GPX DOSYASINI İŞLE
  // ========================================

  async function handleFile(file) {

    if (
      !file ||
      readingRef.current ||
      isSaving
    ) {
      return
    }

    readingRef.current = true

    setIsReading(true)
    setIsDragging(false)
    setError('')
    setGpxData(null)
    setForm({ ...INITIAL_FORM })

    onPreview?.(null)

    try {

      const result =
        await readGPXFile(file)

      setGpxData(result)

      setForm({
        ...INITIAL_FORM,
        name: result.name,
        description: result.description || ''
      })

      onPreview?.(result)

    } catch (fileError) {

      setError(
        fileError.message ||
        'GPX dosyası okunamadı.'
      )

      setGpxData(null)

      onPreview?.(null)

    } finally {

      readingRef.current = false

      setIsReading(false)

    }
  }

  // ========================================
  // DOSYA SEÇME
  // ========================================

  function handleFileChange(event) {

    const file = event.target.files?.[0]

    event.target.value = ''

    handleFile(file)
  }

  function openFileDialog() {

    if (busy) return

    fileInputRef.current?.click()
  }

  // ========================================
  // SÜRÜKLE VE BIRAK
  // ========================================

  function handleDragOver(event) {

    event.preventDefault()

    if (!busy) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(event) {

    event.preventDefault()

    if (
      !event.currentTarget.contains(
        event.relatedTarget
      )
    ) {
      setIsDragging(false)
    }
  }

  function handleDrop(event) {

    event.preventDefault()

    setIsDragging(false)

    if (busy) return

    const files = event.dataTransfer.files

    if (files.length !== 1) {

      setError(
        'Lütfen tek bir GPX dosyası yükleyin.'
      )

      return
    }

    handleFile(files[0])
  }

  // ========================================
  // GPX DOSYASINI TEMİZLE
  // ========================================

  function clearFile() {

    if (busy) return

    setGpxData(null)
    setError('')
    setForm({ ...INITIAL_FORM })

    onPreview?.(null)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // ========================================
  // FORM VERİLERİNİ GÜNCELLE
  // ========================================

  function updateForm(field, value) {

    setForm(previous => ({
      ...previous,
      [field]: value
    }))
  }

  // ========================================
  // ROTAYI KAYDET
  // ========================================

  async function handleSubmit(event) {

    event.preventDefault()

    if (
      !gpxData ||
      busy ||
      typeof onSave !== 'function'
    ) {
      return
    }

    setError('')

    if (!form.name.trim()) {

      setError('Lütfen rota adını girin.')

      return
    }

    if (!form.location.trim()) {

      setError('Lütfen rota konumunu girin.')

      return
    }

    setIsSaving(true)

    try {

      await onSave({
        gpx: gpxData,

        name: form.name.trim(),

        location: form.location.trim(),

        category: form.category,

        difficulty: form.difficulty,

        description: form.description.trim()
      })

    } catch (saveError) {

      setError(
        saveError.message ||
        'GPX rotası kaydedilemedi.'
      )

    } finally {

      setIsSaving(false)

    }
  }

  // ========================================
  // PANELİ KAPAT
  // ========================================

  function handleClose() {

    if (busy) return

    onPreview?.(null)

    onClose?.()
  }

  // ========================================
  // İSTATİSTİKLER
  // ========================================

  const statistics = gpxData?.statistics

  const cards = statistics
    ? [
        {
          label: 'Toplam mesafe',
          value: formatDistance(
            statistics.distanceKm
          ),
          icon: Route
        },
        {
          label: 'Kayıt süresi',
          value: Number.isFinite(
            statistics.duration
          )
            ? formatDuration(
                statistics.duration
              )
            : '—',
          icon: Clock
        },
        {
          label: 'Toplam yükseliş',
          value: formatElevation(
            statistics.elevationGain
          ),
          icon: TrendingUp
        },
        {
          label: 'Toplam iniş',
          value: formatElevation(
            statistics.elevationLoss
          ),
          icon: TrendingDown
        },
        {
          label: 'Maksimum rakım',
          value: formatElevation(
            statistics.maxElevation
          ),
          icon: Mountain
        },
        {
          label: 'Minimum rakım',
          value: formatElevation(
            statistics.minElevation
          ),
          icon: Mountain
        },
        {
          label: 'Ortalama hız',
          value: Number.isFinite(
            statistics.averageSpeed
          )
            ? `${statistics.averageSpeed.toFixed(2)} km/sa`
            : '—',
          icon: Gauge
        },
        {
          label: 'GPS noktası',
          value:
            statistics.pointCount.toLocaleString(
              'tr-TR'
            ),
          icon: MapPin
        },
        {
          label: 'GPS segmenti',
          value: statistics.segmentCount,
          icon: Layers
        }
      ]
    : []

  // ========================================
  // YÜKSELTİ PROFİLİ
  // ========================================

  const fullProfile =
    statistics?.elevationProfile ?? []

  // Çok büyük dosyalarda grafik performansını koru
  const chartStep = Math.max(
    1,
    Math.ceil(fullProfile.length / 1000)
  )

  const chartData = fullProfile.filter(
    (_, index) =>
      index % chartStep === 0 ||
      index === fullProfile.length - 1
  )

  // ========================================
  // KULLANICI ARAYÜZÜ
  // ========================================

  return (

    <div className="gpx-importer">

      {/* PANEL BAŞLIĞI */}

      <div className="gpx-header">

        <div className="gpx-header-title">

          <UploadCloud size={26} />

          <div>

            <h2>GPX Yükle</h2>

            <span>
              TrailExplorer GPX Import
            </span>

          </div>

        </div>

        <button
          type="button"
          className="gpx-close-button"
          onClick={handleClose}
          disabled={busy}
          aria-label="GPX panelini kapat"
        >
          <X size={20} />
        </button>

      </div>

      {/* AÇIKLAMA */}

      <p className="gpx-description">

        GPX dosyalarını yükleyerek rotaları
        haritada inceleyebilir ve
        topluluğa ekleyebilirsin.

      </p>

      {/* GİZLİ DOSYA INPUT'U */}

      <input
        ref={fileInputRef}
        type="file"
        accept=".gpx,application/gpx+xml"
        onChange={handleFileChange}
        disabled={busy}
        hidden
      />

      {/* DOSYA YÜKLEME ALANI */}

      <div
        className={`gpx-dropzone ${
          isDragging ? 'dragging' : ''
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >

        {isReading ? (

          <>

            <Loader2
              size={38}
              className="gpx-spinner"
            />

            <strong>
              GPX dosyası okunuyor...
            </strong>

          </>

        ) : (

          <>

            <FileUp size={42} />

            <strong>
              GPX dosyanı buraya sürükle
            </strong>

            <span>
              veya bilgisayarından seç
            </span>

            <button
              type="button"
              className="gpx-select-button"
              onClick={openFileDialog}
              disabled={busy}
            >
              Dosya Seç
            </button>

            <small>
              .gpx • Maksimum 10 MB
            </small>

          </>

        )}

      </div>

      {/* HATA MESAJI */}

      {error && (

        <div
          className="gpx-error"
          role="alert"
        >

          <AlertTriangle size={20} />

          <span>{error}</span>

        </div>

      )}

      {/* BAŞARILI DOSYA YÜKLEME */}

      {gpxData && (

        <>

          <div className="gpx-file-card">

            <FileCheck size={26} />

            <div className="gpx-file-info">

              <strong>
                {gpxData.fileName}
              </strong>

              <span>
                {formatFileSize(
                  gpxData.fileSize
                )}
              </span>

            </div>

            <button
              type="button"
              className="gpx-remove-button"
              onClick={clearFile}
              disabled={busy}
              aria-label="Yüklenen dosyayı kaldır"
            >
              <Trash2 size={19} />
            </button>

          </div>

          <div className="gpx-success">

            <CheckCircle2 size={19} />

            GPX dosyası başarıyla okundu.

          </div>

          {/* ROTA TÜRÜ */}

          <div className="gpx-source-type">

            <Info size={18} />

            <span>

              {gpxData.sourceType === 'track'
                ? 'Kaydedilmiş GPS güzergâhı (Track)'
                : 'Planlanmış GPX rotası (Route)'}

            </span>

          </div>

          {/* İSTATİSTİKLER */}

          <h3 className="gpx-section-title">
            Rota İstatistikleri
          </h3>

          <div className="gpx-stats-grid">

            {cards.map(card => {

              const Icon = card.icon

              return (

                <div
                  className="gpx-stat-card"
                  key={card.label}
                >

                  <Icon size={19} />

                  <span>{card.label}</span>

                  <strong>{card.value}</strong>

                </div>

              )
            })}

          </div>

          {/* EKSİK ZAMAN BİLGİSİ */}

          {!statistics.hasCompleteTime && (

            <div className="gpx-notice">

              <Info size={19} />

              <span>
                Bu GPX dosyasında yeterli veya
                geçerli zaman bilgisi bulunmuyor.
                Süre ve ortalama hız
                hesaplanamadı.
              </span>

            </div>

          )}

          {/* EKSİK RAKIM BİLGİSİ */}

          {!statistics.hasElevation && (

            <div className="gpx-notice">

              <Info size={19} />

              <span>
                GPX dosyasında rakım verisi
                bulunmuyor.
              </span>

            </div>

          )}

          {/* BİRDEN FAZLA SEGMENT */}

          {statistics.segmentCount > 1 && (

            <div className="gpx-notice">

              <Layers size={19} />

              <span>
                Bu dosya birden fazla GPS
                segmenti içeriyor.
                Kesintili yürüyüş bölümleri
                ön izlemede ayrı gösterilecek.
              </span>

            </div>

          )}

          {/* YÜKSELTİ PROFİLİ */}

          {statistics.hasElevation && (

            <div className="gpx-elevation-card">

              <h3>Yükselti Profili</h3>

              <ResponsiveContainer
                width="100%"
                height={180}
              >

                <AreaChart data={chartData}>

                  <CartesianGrid
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="distance"
                    type="number"
                    domain={[0, 'dataMax']}
                    tickFormatter={value =>
                      `${Number(value).toFixed(1)}`
                    }
                    tick={{ fontSize: 10 }}
                  />

                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={value =>
                      `${value} m`
                    }
                    width={45}
                    domain={[
                      'auto',
                      'auto'
                    ]}
                  />

                  <Tooltip
                    labelFormatter={value =>
                      `${Number(value).toFixed(2)} km`
                    }
                    formatter={value => [
                      `${value} m`,
                      'Rakım'
                    ]}
                  />

                  <Area
                    type="linear"
                    dataKey="elevation"
                    stroke="#166534"
                    strokeWidth={2}
                    fill="#dcfce7"
                    connectNulls={false}
                    isAnimationActive={false}
                  />

                </AreaChart>

              </ResponsiveContainer>

              <span className="gpx-chart-caption">
                Mesafe (km) / Rakım (m)
              </span>

            </div>

          )}

          {/* ROTA KAYIT FORMU */}

          <form
            className="gpx-form"
            onSubmit={handleSubmit}
          >

            <h3 className="gpx-section-title">
              Rota Bilgileri
            </h3>

            <label>

              Rota adı *

              <input
                type="text"
                value={form.name}
                onChange={event =>
                  updateForm(
                    'name',
                    event.target.value
                  )
                }
                placeholder="Rota adı"
                maxLength={150}
                disabled={busy}
                required
              />

            </label>

            <label>

              Konum *

              <input
                type="text"
                value={form.location}
                onChange={event =>
                  updateForm(
                    'location',
                    event.target.value
                  )
                }
                placeholder="Örn. Kumluca, Antalya"
                maxLength={150}
                disabled={busy}
                required
              />

            </label>

            <label>

              Kategori

              <select
                value={form.category}
                onChange={event =>
                  updateForm(
                    'category',
                    event.target.value
                  )
                }
                disabled={busy}
              >

                <option>Doğa Yürüyüşü</option>
                <option>Trekking</option>
                <option>Dağcılık</option>
                <option>Koşu</option>
                <option>Bisiklet</option>
                <option>Diğer</option>

              </select>

            </label>

            <label>

              Zorluk seviyesi

              <select
                value={form.difficulty}
                onChange={event =>
                  updateForm(
                    'difficulty',
                    event.target.value
                  )
                }
                disabled={busy}
              >

                <option>Kolay</option>
                <option>Orta</option>
                <option>Zor</option>

              </select>

            </label>

            <label>

              Açıklama

              <textarea
                value={form.description}
                onChange={event =>
                  updateForm(
                    'description',
                    event.target.value
                  )
                }
                placeholder="Rota hakkında bilgi..."
                rows={5}
                maxLength={5000}
                disabled={busy}
              />

            </label>

            {/* PAYLAŞIM BİLGİSİ */}

            <div className="gpx-publish-info">

              <Info size={19} />

              <span>
                Kaydettiğin rota, anonim kullanıcı
                adınla topluluk rotalarına
                eklenecektir. GPX dosyanın
                konum bilgilerini paylaşmadan
                önce kontrol et.
              </span>

            </div>

            {/* KAYDETME BUTONU */}

            <button
              type="submit"
              className="gpx-save-button"
              disabled={
                busy ||
                !form.name.trim() ||
                !form.location.trim() ||
                typeof onSave !== 'function'
              }
            >

              {isSaving ? (

                <>

                  <Loader2
                    size={20}
                    className="gpx-spinner"
                  />

                  Kaydediliyor...

                </>

              ) : (

                <>

                  <Save size={20} />

                  Rotayı Kaydet ve Yayınla

                </>

              )}

            </button>

          </form>

        </>

      )}

    </div>

  )
}
