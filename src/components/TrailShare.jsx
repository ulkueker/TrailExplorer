
import {
  useState,
  useEffect,
  useRef
} from 'react'

import {
  Share2,
  X,
  Copy,
  Check,
  Link2,
  Mountain,
  MapPin,
  Route,
  Info,
  AlertTriangle,
  ExternalLink,
  Smartphone
} from 'lucide-react'

import {
  createTrailShareURL,
  formatTrailDistance
} from '../utils/trailDetailUtils.js'

// ==========================================
// TRAILEXPLORER - TRAIL SHARE
// ==========================================

export default function TrailShare({
  trail,
  onClose
}) {

  // ========================================
  // STATE DEĞİŞKENLERİ
  // ========================================

  const [copied, setCopied] =
    useState(false)

  const [error, setError] =
    useState('')

  const [isSharing, setIsSharing] =
    useState(false)

  const inputRef = useRef(null)

  const closeButtonRef = useRef(null)

  const dialogRef = useRef(null)

  const copyTimeoutRef = useRef(null)

  // ========================================
  // PAYLAŞIM BAĞLANTISI
  // ========================================

  let shareURL = ''

  let urlError = ''

  if (trail) {

    try {

      shareURL = createTrailShareURL(
        trail
      )

    } catch (shareError) {

      urlError =
        shareError.message ||
        'Paylaşım bağlantısı oluşturulamadı.'

    }
  }

  // ========================================
  // YEREL SUNUCU KONTROLÜ
  // ========================================

  const isLocalhost = [
    'localhost',
    '127.0.0.1',
    '[::1]'
  ].includes(window.location.hostname)

  // ========================================
  // WEB SHARE API DESTEĞİ
  // ========================================

  const canNativeShare =
    typeof navigator.share === 'function'

  // ========================================
  // KLAVYE VE ODAK KONTROLÜ
  // ========================================

  useEffect(() => {

    if (!trail) return

    const previousFocus =
      document.activeElement

    closeButtonRef.current?.focus()

    function handleKeyDown(event) {

      // ESC ile paylaşım panelini kapat

      if (
        event.key === 'Escape' &&
        !isSharing
      ) {

        event.preventDefault()

        onClose?.()

        return

      }

      // Klavye odağını pencere içinde tut

      if (
        event.key !== 'Tab' ||
        !dialogRef.current
      ) {
        return
      }

      const focusableElements =
        dialogRef.current.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]'
        )

      const first =
        focusableElements[0]

      const last =
        focusableElements[
          focusableElements.length - 1
        ]

      if (!first || !last) return

      if (
        event.shiftKey &&
        document.activeElement === first
      ) {

        event.preventDefault()

        last.focus()

      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {

        event.preventDefault()

        first.focus()

      }

    }

    document.addEventListener(
      'keydown',
      handleKeyDown
    )

    return () => {

      document.removeEventListener(
        'keydown',
        handleKeyDown
      )

      previousFocus?.focus?.()

    }

  }, [trail, onClose, isSharing])

  // ========================================
  // ZAMANLAYICI TEMİZLEME
  // ========================================

  useEffect(() => {

    return () => {

      if (copyTimeoutRef.current) {

        clearTimeout(
          copyTimeoutRef.current
        )

      }

    }

  }, [])

  // ========================================
  // BAĞLANTIYI PANOYA KOPYALA
  // ========================================

  async function handleCopy() {

    if (!shareURL) return

    setError('')

    try {

      if (
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText
          !== 'function'
      ) {

        throw new Error(
          'Clipboard API desteklenmiyor.'
        )

      }

      await navigator.clipboard.writeText(
        shareURL
      )

      setCopied(true)

      if (copyTimeoutRef.current) {

        clearTimeout(
          copyTimeoutRef.current
        )

      }

      copyTimeoutRef.current =
        setTimeout(() => {

          setCopied(false)

        }, 3000)

    } catch {

      // Otomatik kopyalama başarısız olursa
      // kullanıcıya manuel kopyalama sun

      inputRef.current?.focus()

      inputRef.current?.select()

      setError(
        'Bağlantı otomatik olarak kopyalanamadı. Seçili bağlantıyı Ctrl + C ile kopyalayabilirsin.'
      )

    }

  }

  // ========================================
  // CİHAZIN PAYLAŞIM MENÜSÜ
  // ========================================

  async function handleNativeShare() {

    if (
      !shareURL ||
      !canNativeShare ||
      isSharing
    ) {
      return
    }

    setError('')

    setIsSharing(true)

    try {

      await navigator.share({

        title: trail.name,

        text:
          `${trail.name} - TrailExplorer yürüyüş rotası`,

        url: shareURL

      })

    } catch (shareError) {

      // Kullanıcının paylaşımı iptal etmesi
      // bir uygulama hatası değildir

      if (
        shareError.name !== 'AbortError'
      ) {

        setError(
          'Cihazın paylaşım menüsü açılamadı. Bağlantıyı kopyalayarak paylaşabilirsin.'
        )

      }

    } finally {

      setIsSharing(false)

    }

  }

  // ========================================
  // BAĞLANTIYI YENİ SEKMEDE AÇ
  // ========================================

  function handleOpenLink() {

    if (!shareURL) return

    window.open(
      shareURL,
      '_blank',
      'noopener,noreferrer'
    )

  }

  // ========================================
  // PANELİ KAPAT
  // ========================================

  function handleClose() {

    if (isSharing) return

    onClose?.()

  }

  function handleOverlayClick(event) {

    if (
      event.target === event.currentTarget
    ) {

      handleClose()

    }

  }

  // ========================================
  // ROTA KONTROLÜ
  // ========================================

  if (!trail) return null

  // ========================================
  // KULLANICI ARAYÜZÜ
  // ========================================

  return (

    <div
      className="ts-overlay"
      onClick={handleOverlayClick}
    >

      <section
        ref={dialogRef}
        className="ts-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ts-dialog-title"
      >

        {/* PANEL BAŞLIĞI */}

        <div className="ts-header">

          <div className="ts-header-icon">

            <Share2 size={26} />

          </div>

          <div className="ts-header-title">

            <h2 id="ts-dialog-title">

              Rotayı Paylaş

            </h2>

            <span>

              TrailExplorer Route Sharing

            </span>

          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className="ts-close-button"
            onClick={handleClose}
            disabled={isSharing}
            aria-label="Paylaşım panelini kapat"
          >

            <X size={22} />

          </button>

        </div>

        {/* ROTA ÖZET KARTI */}

        <div className="ts-trail-card">

          {trail.image ? (

            <img
              src={trail.image}
              alt={trail.name}
              className="ts-trail-image"
            />

          ) : (

            <div className="ts-image-placeholder">

              <Mountain size={34} />

            </div>

          )}

          <div className="ts-trail-info">

            <strong>

              {trail.name}

            </strong>

            <span>

              <MapPin size={14} />

              {trail.location ||
                'Konum belirtilmemiş'}

            </span>

            <span>

              <Route size={14} />

              {formatTrailDistance(
                trail.distance
              )}

              {' · '}

              {trail.difficulty || '—'}

            </span>

          </div>

        </div>

        {/* BAĞLANTI OLUŞTURMA HATASI */}

        {urlError && (

          <div
            className="ts-error"
            role="alert"
          >

            <AlertTriangle size={20} />

            <span>{urlError}</span>

          </div>

        )}

        {/* ROTA BAĞLANTISI */}

        <div className="ts-link-section">

          <label htmlFor="ts-share-url">

            <Link2 size={17} />

            Rota bağlantısı

          </label>

          <input
            ref={inputRef}
            id="ts-share-url"
            type="text"
            value={shareURL}
            readOnly
            spellCheck={false}
            onFocus={event =>
              event.target.select()
            }
          />

        </div>

        {/* KOPYALAMA BUTONU */}

        <button
          type="button"
          className={`ts-copy-button ${
            copied ? 'copied' : ''
          }`}
          onClick={handleCopy}
          disabled={!shareURL}
        >

          {copied ? (

            <>

              <Check size={20} />

              Bağlantı Kopyalandı

            </>

          ) : (

            <>

              <Copy size={20} />

              Bağlantıyı Kopyala

            </>

          )}

        </button>

        {/* KOPYALAMA BİLDİRİMİ */}

        {copied && (

          <div
            className="ts-success"
            role="status"
          >

            <Check size={18} />

            Bağlantı panoya kopyalandı.

          </div>

        )}

        {/* DİĞER PAYLAŞIM SEÇENEKLERİ */}

        <div className="ts-other-actions">

          <button
            type="button"
            className="ts-secondary-button"
            onClick={handleOpenLink}
            disabled={!shareURL}
          >

            <ExternalLink size={18} />

            Yeni Sekmede Aç

          </button>

          {canNativeShare && (

            <button
              type="button"
              className="ts-secondary-button"
              onClick={handleNativeShare}
              disabled={
                !shareURL || isSharing
              }
            >

              <Smartphone size={18} />

              {isSharing
                ? 'Paylaşılıyor...'
                : 'Cihazla Paylaş'}

            </button>

          )}

        </div>

        {/* HATA MESAJI */}

        {error && (

          <div
            className="ts-error"
            role="alert"
          >

            <AlertTriangle size={20} />

            <span>{error}</span>

          </div>

        )}

        {/* LOCALHOST BİLGİLENDİRMESİ */}

        {isLocalhost && (

          <div className="ts-notice">

            <Info size={20} />

            <span>

              Bu uygulama yerel sunucuda
              çalışmaktadır. Paylaşım bağlantısı
              yalnızca aynı TrailExplorer
              sunucusuna erişilebildiğinde
              çalışacaktır.

            </span>

          </div>

        )}

        {/* ALT BİLGİ */}

        <div className="ts-footer">

          <Mountain size={15} />

          TrailExplorer

          <span>•</span>

          Keşfet, Kaydet, Paylaş

        </div>

      </section>

    </div>

  )

}
