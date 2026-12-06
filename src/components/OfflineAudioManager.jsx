import { useState, useEffect } from 'react'

import {
  Headphones,
  Download,
  Trash2,
  HardDrive,
  CheckCircle
} from 'lucide-react'

import {
  AUDIO_FILES,
  getOfflineAudioStatus,
  downloadOfflineAudio,
  deleteOfflineAudio,
  formatAudioSize
} from '../utils/offlineAudioStorage.js'

export default function OfflineAudioManager() {

  const [status, setStatus] = useState({
    count: 0,
    total: AUDIO_FILES.length,
    bytes: 0,
    ready: false
  })

  const [busy, setBusy] = useState(true)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {

    let active = true

    getOfflineAudioStatus()
      .then(result => {
        if (active) setStatus(result)
      })
      .catch(error => {
        if (active) setError(error.message)
      })
      .finally(() => {
        if (active) setBusy(false)
      })

    return () => {
      active = false
    }

  }, [])

  async function handleDownload() {

    setBusy(true)
    setError('')
    setProgress(0)

    try {

      const result = await downloadOfflineAudio(
        (completed, total) => {

          setProgress(
            Math.round(completed / total * 100)
          )

        }
      )

      setStatus(result)

    } catch (error) {

      setError(error.message)

      try {
        setStatus(await getOfflineAudioStatus())
      } catch {
        // Keep the previous visible status.
      }

    } finally {

      setBusy(false)
      setProgress(null)

    }

  }

  async function handleDelete() {

    if (!window.confirm(
      'İndirilen kültürel ses dosyaları silinsin mi?'
    )) {
      return
    }

    setBusy(true)
    setError('')

    try {

      setStatus(await deleteOfflineAudio())

    } catch (error) {

      setError(error.message)

    } finally {

      setBusy(false)

    }

  }

  return (

    <section className="cultural-poi-card">

      <div className="cultural-poi-title">

        <div className="cultural-poi-icon">
          <Headphones size={22} color="#194b36" />
        </div>

        <div className="cultural-poi-name">

          <strong>Çevrimdışı Ses Paketi</strong>

          <small>Gelidonya Kültür Rehberi</small>

        </div>

      </div>

      <p style={{
        fontSize: 12,
        lineHeight: 1.6,
        color: '#64748b'
      }}>

        Dört kültürel anlatımı indirerek
        bağlantı olmadan dinleyebilirsin.

      </p>

      <div className="cultural-location-status">

        {status.ready
          ? <CheckCircle size={18} />
          : <HardDrive size={18} />}

        <div>

          <strong>

            {status.ready
              ? 'Çevrimdışı kullanıma hazır'
              : 'Ses paketi tam indirilmedi'}

          </strong>

          <div>

            {status.count}/{status.total} ses dosyası

          </div>

          <div>

            Depolama: {formatAudioSize(status.bytes)}

          </div>

        </div>

      </div>

      {progress !== null && (

        <div style={{ marginBottom: 12 }}>

          <small>İndirme: %{progress}</small>

          <progress
            max={100}
            value={progress}
            style={{ width: '100%' }}
          />

        </div>

      )}

      <button
        type="button"
        className="voice-test-button"
        disabled={busy || status.ready}
        onClick={handleDownload}
      >

        <Download size={17} />

        {status.ready
          ? 'Ses Paketi İndirildi'
          : busy
            ? 'İşlem devam ediyor...'
            : 'Ses Paketini İndir'}

      </button>

      <button
        type="button"
        className="voice-test-button"
        disabled={busy || status.count === 0}
        onClick={handleDelete}
        style={{ marginTop: 8 }}
      >

        <Trash2 size={17} />

        Ses Paketini Sil

      </button>

      {error && (

        <p role="alert" style={{
          color: '#b91c1c',
          fontSize: 12
        }}>
          {error}
        </p>

      )}

      <p className="cultural-guide-footer">

        Ses dosyaları bu tarayıcıda saklanır.
        Harita önbelleği silinmez.

      </p>

    </section>

  )

}