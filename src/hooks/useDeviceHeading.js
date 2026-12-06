import {
  useState,
  useRef,
  useEffect
} from 'react'

import {
  readDeviceHeading,
  smoothHeading,
  getScreenAngle,
  HEADING_TIMEOUT
} from '../utils/deviceOrientationUtils.js'

export default function useDeviceHeading() {

  const sessionRef = useRef({
    generation: 0
  })

  const [active, setActive] = useState(false)

  const [requesting, setRequesting] = useState(false)

  const [reading, setReading] = useState(null)

  const [error, setError] = useState('')

  useEffect(() => {

    const session = sessionRef.current

    return () => {
      session.generation++
    }

  }, [])

  async function start() {

    const session = sessionRef.current

    const generation = ++session.generation

    setError('')
    setReading(null)
    setRequesting(true)

    try {

      if (!window.isSecureContext) {
        throw new Error(
          'Cihaz pusulası güvenli bağlantı gerektiriyor.'
        )
      }

      const OrientationEvent =
        window.DeviceOrientationEvent

      if (!OrientationEvent) {
        throw new Error(
          'Bu tarayıcı yön sensörünü desteklemiyor.'
        )
      }

      // Permission must be requested from a user gesture.

      if (
        typeof OrientationEvent.requestPermission ===
        'function'
      ) {

        const permission =
          await OrientationEvent.requestPermission(true)

        if (permission !== 'granted') {
          throw new Error(
            'Yön sensörü izni verilmedi.'
          )
        }

      }

      if (session.generation !== generation) {
        return
      }

      setActive(true)

    } catch (error) {

      if (session.generation !== generation) {
        return
      }

      setActive(false)

      setError(error.message)

    } finally {

      if (session.generation === generation) {
        setRequesting(false)
      }

    }

  }

  function stop() {

    sessionRef.current.generation++

    setActive(false)
    setRequesting(false)
    setReading(null)
    setError('')

  }

  useEffect(() => {

    if (!active) return

    let previous = null
    let timeout = null
    let lastUpdate = 0

    function expireReading() {

      previous = null

      setReading(null)

    }

    function handleOrientation(event) {

      const result = readDeviceHeading(
        event,
        getScreenAngle()
      )

      if (!result) return

      clearTimeout(timeout)

      timeout = setTimeout(
        expireReading,
        HEADING_TIMEOUT
      )

      const now = performance.now()

      // Limit UI updates to approximately 10 Hz.

      if (
        previous !== null &&
        now - lastUpdate < 100
      ) {
        return
      }

      previous = smoothHeading(
        previous,
        result.heading
      )

      lastUpdate = now

      setReading({
        ...result,
        heading: previous
      })

    }

    function handleScreenChange() {

      clearTimeout(timeout)

      expireReading()

    }

    window.addEventListener(
      'deviceorientationabsolute',
      handleOrientation
    )

    window.addEventListener(
      'deviceorientation',
      handleOrientation
    )

    window.addEventListener(
      'orientationchange',
      handleScreenChange
    )

    window.screen?.orientation?.addEventListener?.(
      'change',
      handleScreenChange
    )

    return () => {

      clearTimeout(timeout)

      window.removeEventListener(
        'deviceorientationabsolute',
        handleOrientation
      )

      window.removeEventListener(
        'deviceorientation',
        handleOrientation
      )

      window.removeEventListener(
        'orientationchange',
        handleScreenChange
      )

      window.screen?.orientation?.removeEventListener?.(
        'change',
        handleScreenChange
      )

    }

  }, [active])

  return {
    active,
    requesting,
    reading,
    error,
    start,
    stop
  }

}