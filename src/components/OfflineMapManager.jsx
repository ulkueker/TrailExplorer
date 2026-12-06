import {
  useEffect,
  useRef,
  useState
} from 'react'

import {

  Map,

  Download,

  Trash2,

  HardDrive,

  CheckCircle,

  LoaderCircle,

  AlertCircle,

  ChevronDown

} from 'lucide-react'

import {

  OFFLINE_REGION,

  getRegionStatus,

  downloadRegion,

  deleteRegion,

  getStorageEstimate,

  formatMapBytes

} from '../utils/offlineMapStorage'

// ==========================================
// TRAILEXPLORER - OFFLINE MAP MANAGER
// ==========================================

function OfflineMapManager() {

  const [status, setStatus] =
    useState(null)

  const [storage, setStorage] =
    useState(null)

  const [busy, setBusy] =
    useState('loading')

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const busyRef = useRef(true)

  // ========================================
  // LOAD REGION STATUS
  // ========================================

  useEffect(() => {

    let active = true

    async function initialize() {

      try {

        const result =
          await getRegionStatus()

        const estimate =
          await getStorageEstimate()

        if (active) {

          setStatus(result)

          setStorage(estimate)

        }

      } catch (error) {

        if (active) {

          setError(
            error.message ||
            'Harita durumu okunamadı.'
          )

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

  }, [])

  // ========================================
  // DOWNLOAD OR DELETE REGION
  // ========================================

  async function handleAction(action) {

    if (busyRef.current) return

    if (action === 'delete') {

      const confirmed = window.confirm(
        'Gelidonya çevrimdışı haritası silinsin mi?'
      )

      if (!confirmed) return

    }

    busyRef.current = true

    setBusy(action)

    setError('')

    setMessage('')

    try {

      const result = action === 'download'

        ? await downloadRegion()

        : await deleteRegion()

      setStatus(result)

      setStorage(
        await getStorageEstimate()
      )

      setMessage(

        action === 'download'

          ? 'Harita başarıyla cihazınıza kaydedildi.'

          : 'Çevrimdışı harita cihazınızdan kaldırıldı.'

      )

    } catch (error) {

      setError(
        error.message ||
        'Harita işlemi başarısız.'
      )

    } finally {

      busyRef.current = false

      setBusy('')

    }

  }

  const downloaded =
    status?.downloaded === true

  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <details className="offline-manager">

      <summary className="om-header">

        <Map size={21} />

        <div>

          <strong>
            Çevrimdışı Haritalar
          </strong>

          <small>
            {downloaded
              ? '1 bölge indirildi'
              : 'Haritalarınızı yönetin'}
          </small>

        </div>

        <ChevronDown
          size={18}
          className="om-chevron"
        />

      </summary>

      <div className="om-content">

        <img

          src="/images/gelidonya.jpeg"

          alt="Gelidonya bölgesi"

          className="om-cover"

          loading="lazy"

        />

        <h3>
          {OFFLINE_REGION.name}
        </h3>

        <p className="om-location">
          {OFFLINE_REGION.location}
        </p>

        <div className="om-stats">

          <div>

            <small>Coğrafi nesne</small>

            <strong>
              {OFFLINE_REGION.features}
            </strong>

          </div>

          <div>

            <small>Veri boyutu</small>

            <strong>

              {formatMapBytes(
                downloaded

                  ? status.bytes

                  : OFFLINE_REGION.estimatedBytes
              )}

            </strong>

          </div>

          <div>

            <small>Yol ve patika</small>

            <strong>
              {OFFLINE_REGION.roads}
            </strong>

          </div>

          <div>

            <small>İlgi noktası</small>

            <strong>
              {OFFLINE_REGION.points}
            </strong>

          </div>

        </div>

        <div

          className={`om-status ${
            downloaded ? 'om-ready' : ''
          }`}

        >

          {busy === 'loading' ? (

            <>
              <LoaderCircle size={17} />
              Harita durumu kontrol ediliyor
            </>

          ) : downloaded ? (

            <>
              <CheckCircle size={17} />
              Harita cihazda kayıtlı
            </>

          ) : status ? (

            <>
              <HardDrive size={17} />
              Henüz indirilmedi
            </>

          ) : (

            <>
              <AlertCircle size={17} />
              Harita durumu bilinmiyor
            </>

          )}

        </div>

        {!downloaded && (

          <button

            type="button"

            className="om-download"

            disabled={Boolean(busy)}

            onClick={() =>
              handleAction('download')
            }

          >

            {busy === 'download' ? (

              <>
                <LoaderCircle
                  size={18}
                  className="om-spin"
                />
                Harita indiriliyor...
              </>

            ) : (

              <>
                <Download size={18} />
                Haritayı İndir
              </>

            )}

          </button>

        )}

        {(downloaded ||
          (!status && !busy)) && (

          <button

            type="button"

            className="om-delete"

            disabled={Boolean(busy)}

            onClick={() =>
              handleAction('delete')
            }

          >

            <Trash2 size={17} />

            {busy === 'delete'

              ? 'Harita siliniyor...'

              : 'İndirilen Haritayı Sil'}

          </button>

        )}

        <button
          type="button"
          className="om-show-map"
          disabled={Boolean(busy)}
          onClick={() => {

            window.dispatchEvent(
              new CustomEvent(
                'trailexplorer:show-offline-region'
              )
            )

          }}
        >

          <Map size={18} />

          Bölgeyi Haritada Göster

        </button>

        {storage && (

          <div className="om-storage">

            <HardDrive size={17} />

            <div>

              <strong>
                Tarayıcı depolama alanı
              </strong>

              <small>

                {formatMapBytes(storage.usage)}

                {' / '}

                {formatMapBytes(storage.quota)}

              </small>

            </div>

          </div>

        )}

        {message && (

          <div
            className="om-message"
            role="status"
          >

            <CheckCircle size={17} />

            {message}

          </div>

        )}

        {error && (

          <div
            className="om-error"
            role="alert"
          >

            <AlertCircle size={17} />

            {error}

          </div>

        )}

        <p className="om-note">

          Harita verileri cihazınızda saklanır.
          Tam çevrimdışı uygulama açılışı
          Service Worker entegrasyonuyla
          desteklenecektir.

        </p>

        <a

          className="om-attribution"

          href="https://www.openstreetmap.org/copyright"

          target="_blank"

          rel="noopener noreferrer"

        >

          © OpenStreetMap contributors

        </a>

      </div>

    </details>

  )

}

export default OfflineMapManager