import { useState, useRef, useEffect } from 'react'

import {

  Headphones,

  Play,

  Square,

  Compass

} from 'lucide-react'

import { culturalPois } from '../data/culturalPois.js'

import {

  getDirectionLabel,

  angleToAudioPosition

} from '../utils/spatialAudioUtils.js'

import {

  SpatialAudioEngine

} from '../utils/spatialAudioEngine.js'

export default function SpatialAudioTest() {

  const engineRef = useRef(null)

  const requestRef = useRef({ generation: 0 })

  const [selectedId, setSelectedId] =
    useState('gelidonya-lighthouse')

  const [angle, setAngle] = useState(0)

  const [volume, setVolume] = useState(0.6)

  const [status, setStatus] = useState('idle')

  const [error, setError] = useState('')

  const selected = culturalPois.find(

    poi => poi.id === selectedId

  )

  const position =
    angleToAudioPosition(angle)

  useEffect(() => {

    const request = requestRef.current

    return () => {

      request.generation++

      const engine = engineRef.current

      engineRef.current = null

      engine?.close().catch(console.error)

    }

  }, [])

  function changeAngle(value) {

    setAngle(value)

    engineRef.current?.setDirection(value)

  }

  function changeVolume(value) {

    setVolume(value)

    engineRef.current?.setVolume(value)

  }

  function stopAudio() {

    requestRef.current.generation++

    engineRef.current?.stop()

    setStatus('idle')

    setError('')

  }

  async function playAudio() {

    if (!selected) return

    const request = ++requestRef.current.generation

    setError('')

    setStatus('loading')

    try {

      if (!engineRef.current) {

        engineRef.current =
          new SpatialAudioEngine()

      }

      const engine = engineRef.current

      engine.setVolume(volume)

      const started = await engine.play(

        selected.audioFile,

        angle,

        () => {

          if (requestRef.current.generation === request) {

            setStatus('finished')

          }

        }

      )

      if (requestRef.current.generation !== request) {
        return
      }

      setStatus(
        started ? 'playing' : 'idle'
      )

    } catch (error) {

      if (requestRef.current.generation !== request) {
        return
      }

      setError(error.message)

      setStatus('idle')

    }

  }

  return (

    <details

      className="cultural-poi-card"

      style={{ marginBottom: 12 }}

    >

      <summary

        style={{

          cursor: 'pointer',

          color: '#194b36',

          fontWeight: 700,

          fontSize: 13

        }}

      >

        Spatial Audio - HRTF Testi

      </summary>

      <p

        style={{

          fontSize: 12,

          lineHeight: 1.6,

          margin: '12px 0',

          color: '#64748b'

        }}

      >

        Stereo kulaklık kullan. Ses oynarken yön
        açısını değiştirerek mekânsal sesi test et.

      </p>

      <label>

        <small>Sesli anlatım</small>

        <select

          value={selectedId}

          disabled={

            status === 'playing' ||

            status === 'loading'

          }

          onChange={event =>

            setSelectedId(event.target.value)

          }

          style={{

            width: '100%',

            padding: 9,

            margin: '8px 0',

            border: '1px solid #d4e3da',

            borderRadius: 8

          }}

        >

          {culturalPois.map(poi => (

            <option key={poi.id} value={poi.id}>

              {poi.name}

            </option>

          ))}

        </select>

      </label>

      <svg

        viewBox="0 0 240 240"

        style={{

          width: '100%',

          maxHeight: 220

        }}

      >

        <circle

          cx="120"

          cy="120"

          r="79"

          fill="#f1f5f2"

          stroke="#cbd5e1"

        />

        <circle

          cx="120"

          cy="120"

          r="55"

          fill="none"

          stroke="#cbd5e1"

          strokeDasharray="4 4"

        />

        <path

          d="M120 41 V199 M41 120 H199"

          stroke="#cbd5e1"

        />

        <text

          x="120" y="25"

          textAnchor="middle"

          fontSize="12"

        >

          Ön

        </text>

        <text

          x="120" y="223"

          textAnchor="middle"

          fontSize="12"

        >

          Arka

        </text>

        <text

          x="21" y="124"

          textAnchor="middle"

          fontSize="12"

        >

          Sol

        </text>

        <text

          x="219" y="124"

          textAnchor="middle"

          fontSize="12"

        >

          Sağ

        </text>

        <line

          x1="120"

          y1="120"

          x2={120 + position.x * 79}

          y2={120 + position.z * 79}

          stroke="#b45309"

          strokeDasharray="5 4"

          strokeWidth="2"

        />

        <circle

          cx="120"

          cy="120"

          r="20"

          fill="#194b36"

        />

        <Headphones

          x="108"

          y="108"

          size={24}

          color="white"

        />

        <circle

          cx={120 + position.x * 79}

          cy={120 + position.z * 79}

          r="11"

          fill="#f97316"

          stroke="white"

          strokeWidth="2"

        />

      </svg>

      <label

        style={{ display: 'block', fontSize: 12 }}

      >

        Ses yönü: {angle}°

        {' - '}

        <strong>{getDirectionLabel(angle)}</strong>

        <input

          type="range"

          min="0"

          max="360"

          step="5"

          value={angle}

          onChange={event =>

            changeAngle(Number(event.target.value))

          }

          style={{ width: '100%' }}

        />

      </label>

      <div

        style={{

          display: 'grid',

          gridTemplateColumns: 'repeat(4, 1fr)',

          gap: 5,

          margin: '12px 0'

        }}

      >

        {[

          [0, 'Ön'],

          [90, 'Sağ'],

          [180, 'Arka'],

          [270, 'Sol']

        ].map(([value, label]) => (

          <button

            key={value}

            type="button"

            aria-pressed={angle === value}

            onClick={() => changeAngle(value)}

            style={{

              padding: '8px 4px',

              border: '1px solid #d4e3da',

              borderRadius: 6,

              cursor: 'pointer',

              fontSize: 11,

              background: angle === value

                ? '#194b36'

                : '#ffffff',

              color: angle === value

                ? '#ffffff'

                : '#194b36'

            }}

          >

            {label}

          </button>

        ))}

      </div>

      <label

        style={{ display: 'block', fontSize: 12 }}

      >

        Ses seviyesi: {Math.round(volume * 100)}%

        <input

          type="range"

          min="0"

          max="1"

          step="0.05"

          value={volume}

          onChange={event =>

            changeVolume(Number(event.target.value))

          }

          style={{ width: '100%' }}

        />

      </label>

      <button

        type="button"

        className="voice-test-button"

        disabled={

          status === 'loading' ||

          status === 'playing'

        }

        onClick={playAudio}

        style={{ marginTop: 12 }}

      >

        <Play size={18} />

        HRTF Sesini Oynat

      </button>

      <button

        type="button"

        className="voice-test-button"

        disabled={

          status !== 'playing' &&

          status !== 'loading'

        }

        onClick={stopAudio}

        style={{ marginTop: 8 }}

      >

        <Square size={17} />

        Sesi Durdur

      </button>

      <div

        className="cultural-location-status"

        role="status"

        style={{ marginTop: 12 }}

      >

        <Compass size={17} />

        <span>

          {status === 'loading'

            ? 'Ses hazırlanıyor...'

            : status === 'playing'

              ? 'HRTF aktif - Mekânsal ses oynatılıyor'

              : status === 'finished'

                ? 'Ses tamamlandı'

                : 'Ses motoru beklemede'}

        </span>

      </div>

      {error && (

        <p

          role="alert"

          style={{

            color: '#b91c1c',

            fontSize: 12

          }}

        >

          {error}

        </p>

      )}

      <small style={{ fontSize: 10, color: '#64748b' }}>

        X: {position.x.toFixed(3)}

        {' | '}

        Y: {position.y.toFixed(3)}

        {' | '}

        Z: {position.z.toFixed(3)}

      </small>

    </details>

  )

}