import { useEffect, useRef, useState } from 'react'

import {
  Route,
  Download,
  Trash2,
  MapPin,
  Footprints,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  LoaderCircle
} from 'lucide-react'

import {
  listOfflineTrails,
  saveOfflineTrail,
  deleteOfflineTrail
} from '../utils/offlineTrailStorage.js'

import {
  calculateRouteDistance
} from '../utils/routeUtils.js'

export default function OfflineTrailManager({

  availableTrails = [],
  records = [],
  onRecordsChange,
  onShow,
  onFollow,
  onDeleted,
  isOffline = false,
  disabled = false

}) {

  const [selectedId, setSelectedId] = useState('')
  const [busy, setBusy] = useState('loading')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busyRef = useRef(true)

  // LOAD DOWNLOADED TRAILS

  useEffect(() => {

    let active = true

    async function initialize() {

      try {

        const saved = await listOfflineTrails()

        if (active) {
          onRecordsChange(saved)
        }

      } catch (error) {

        if (active) {
          setError(error.message)
        }

      } finally {

        if (active) {

          busyRef.current = false
          setBusy('')

        }

      }

    }

    initialize()

    return () => {
      active = false
    }

  }, [onRecordsChange])

  const candidate = availableTrails.find(
    trail => trail.id === selectedId
  )

  const alreadyDownloaded = records.some(
    record => record.trail.id === selectedId
  )

  // DOWNLOAD ROUTE

  async function handleDownload() {

    if (
      busyRef.current ||
      disabled ||
      isOffline ||
      !candidate ||
      alreadyDownloaded
    ) return

    busyRef.current = true

    setBusy('download')
    setError('')
    setMessage('')

    try {

      const saved = await saveOfflineTrail(candidate)

      onRecordsChange(previous => [

        saved,

        ...previous.filter(
          record => record.trail.id !== saved.trail.id
        )

      ])

      setMessage(
        `${candidate.name} cihazınıza kaydedildi.`
      )

      console.info(
        '[OFFLINE TRAILS] Downloaded:',
        candidate.id
      )

    } catch (error) {

      setError(error.message)

    } finally {

      busyRef.current = false
      setBusy('')

    }

  }

  // DELETE ROUTE

  async function handleDelete(record) {

    if (busyRef.current || disabled) return

    if (!window.confirm(
      `${record.trail.name} cihazdan silinsin mi?`
    )) return

    busyRef.current = true

    setBusy('delete')
    setError('')
    setMessage('')

    try {

      await deleteOfflineTrail(record.trail.id)

      onRecordsChange(previous =>
        previous.filter(
          item => item.trail.id !== record.trail.id
        )
      )

      onDeleted?.(record.trail.id)

      setMessage(
        'Çevrimdışı rota cihazdan kaldırıldı.'
      )

      console.info(
        '[OFFLINE TRAILS] Deleted:',
        record.trail.id
      )

    } catch (error) {

      setError(error.message)

    } finally {

      busyRef.current = false
      setBusy('')

    }

  }

  // USER INTERFACE

  return (

    <details className="offline-manager">

      <summary className="om-header">

        <Route size={21} />

        <div>

          <strong>Çevrimdışı Rotalar</strong>

          <small>
            {records.length} rota indirildi
          </small>

        </div>

        <ChevronDown
          size={18}
          className="om-chevron"
        />

      </summary>

      <div className="om-content">

        {busy === 'loading' && (

          <div className="om-status">

            <LoaderCircle size={17} />

            İndirilen rotalar okunuyor...

          </div>

        )}

        {!isOffline && (

          <>

            <h3>Yeni rota indir</h3>

            <select

              aria-label="İndirilecek rota"

              value={selectedId}

              disabled={Boolean(busy) || disabled}

              onChange={event => {

                setSelectedId(event.target.value)
                setError('')
                setMessage('')

              }}

              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: '1px solid #d1d5db',
                marginBottom: 10
              }}

            >

              <option value="">
                Rota seçiniz
              </option>

              {availableTrails.map(trail => (

                <option
                  key={trail.id}
                  value={trail.id}
                >

                  {trail.name}

                  {records.some(
                    item => item.trail.id === trail.id
                  ) ? ' (İndirildi)' : ''}

                </option>

              ))}

            </select>

            <button

              type="button"

              className="om-download"

              disabled={
                Boolean(busy) ||
                disabled ||
                !candidate ||
                alreadyDownloaded
              }

              onClick={handleDownload}

            >

              {busy === 'download'

                ? <LoaderCircle size={17} />

                : <Download size={17} />

              }

              {busy === 'download'
                ? 'Rota indiriliyor...'
                : alreadyDownloaded
                  ? 'Rota zaten indirildi'
                  : 'Rotayı İndir'}

            </button>

            <p className="om-note">

              Gelidonya haritası önceden indirilmiş
              olmalıdır. Yalnızca bölge sınırları
              içindeki veri tabanı rotaları
              desteklenmektedir.

            </p>

          </>

        )}

        {isOffline && (

          <p className="om-note">

            Çevrimdışı moddasınız. İndirilen
            rotaları görüntüleyebilir ve
            takip edebilirsiniz.

          </p>

        )}

        {!records.length && !busy && (

          <p className="om-note">

            Henüz çevrimdışı rota indirilmedi.

          </p>

        )}

        {records.map(record => {

          const trail = record.trail

          const canFollow =
            (trail.segment_count ?? 1) <= 1 &&
            calculateRouteDistance(
              trail.coordinates
            ) > 0

          return (

            <section

              key={trail.id}

              style={{
                border: '1px solid #dce7df',
                borderRadius: 10,
                padding: 12,
                marginTop: 12
              }}

            >

              <h3>{trail.name}</h3>

              <p className="om-location">
                {trail.location}
              </p>

              <div className="om-stats">

                <div>

                  <small>Mesafe</small>

                  <strong>
                    {trail.distance ?? '—'} km
                  </strong>

                </div>

                <div>

                  <small>Koordinat</small>

                  <strong>
                    {trail.coordinates.length}
                  </strong>

                </div>

              </div>

              <div className="om-status om-ready">

                <CheckCircle size={17} />

                Rota cihazda kayıtlı

              </div>

              <button

                type="button"

                className="om-show-map"

                disabled={disabled || Boolean(busy)}

                onClick={() => onShow(trail)}

              >

                <MapPin size={17} />

                Rotayı Haritada Göster

              </button>

              <button

                type="button"

                className="om-download"

                disabled={
                  disabled ||
                  Boolean(busy) ||
                  !canFollow
                }

                onClick={() => onFollow(trail)}

              >

                <Footprints size={17} />

                Rotayı Takip Et

              </button>

              {!canFollow && (

                <p className="om-note">

                  Bu rota otomatik navigasyonu
                  desteklemiyor.

                </p>

              )}

              <button

                type="button"

                className="om-delete"

                disabled={disabled || Boolean(busy)}

                onClick={() => handleDelete(record)}

              >

                <Trash2 size={17} />

                İndirilen Rotayı Sil

              </button>

            </section>

          )

        })}

        {message && (

          <div className="om-message" role="status">

            <CheckCircle size={17} />

            {message}

          </div>

        )}

        {error && (

          <div className="om-error" role="alert">

            <AlertCircle size={17} />

            {error}

          </div>

        )}

        <p className="om-note">

          Rotalar bu tarayıcıda saklanır.
          Harita ve ses paketleri ayrı
          olarak yönetilir.

        </p>

      </div>

    </details>

  )

}