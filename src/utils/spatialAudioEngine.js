import {
  isNavigationSpeaking,
  subscribeAudioPriority
} from './audioPriority.js'

import { loadCulturalAudio } from './offlineAudioStorage.js'
import {

  angleToAudioPosition,

  normalizeAngle

} from './spatialAudioUtils.js'

export class SpatialAudioEngine {

  constructor() {

    this.context = null

    this.panner = null

    this.gain = null

    this.source = null

    this.controller = null

    

    this.angle = 0

    this.volume = 0.6

    this.generation = 0

    this.priorityPaused = false

    this.unsubscribePriority = subscribeAudioPriority(
      () => this.syncNavigationPriority()
    )

  }

  async initialize() {

    if (!this.context) {

      const AudioContextClass =

        window.AudioContext ||

        window.webkitAudioContext

      if (!AudioContextClass) {

        throw new Error(
          'Tarayıcı Web Audio API desteklemiyor.'
        )

      }

      this.context = new AudioContextClass()

      this.panner = this.context.createPanner()

      this.panner.panningModel = 'HRTF'

      this.panner.distanceModel = 'inverse'

      this.panner.refDistance = 1

      this.panner.maxDistance = 10000

      this.panner.rolloffFactor = 0

      this.panner.coneInnerAngle = 360

      this.panner.coneOuterAngle = 360

      this.panner.coneOuterGain = 1

      this.gain = this.context.createGain()

      this.gain.gain.value = this.volume

      this.panner.connect(this.gain)

      this.gain.connect(
        this.context.destination
      )

      this.setDirection(this.angle)

    }

    if (this.context.state !== 'running') {

      await this.context.resume()

    }

    if (this.context.state !== 'running') {

      throw new Error(
        'Ses motoru başlatılamadı.'
      )

    }

    return this.context

  }

  setDirection(angle) {

    this.angle = normalizeAngle(angle)

    if (!this.panner || !this.context) {
      return
    }

    const position =
      angleToAudioPosition(this.angle)

    const time =
      this.context.currentTime

    this.panner.positionX.setTargetAtTime(

      position.x,

      time,

      0.02

    )

    this.panner.positionY.setTargetAtTime(

      position.y,

      time,

      0.02

    )

    this.panner.positionZ.setTargetAtTime(

      position.z,

      time,

      0.02

    )

  }

  syncNavigationPriority(force = false) {

    if (
      !this.source ||
      !this.context ||
      !this.gain ||
      this.context.state === 'closed'
    ) {
      return
    }

    const blocked = isNavigationSpeaking()

    const changed =
      blocked !== this.priorityPaused

    if (!changed && !force) {
      return
    }

    this.priorityPaused = blocked

    const context = this.context

    const time = context.currentTime

    this.gain.gain.cancelScheduledValues(time)

    this.gain.gain.setValueAtTime(

      blocked ? 0 : this.volume,

      time

    )

    if (blocked) {

      context.suspend()
        .then(() => {

          if (
            this.context === context &&
            this.source &&
            this.priorityPaused
          ) {

            console.info(
              '[AUDIO PRIORITY] Cultural audio paused'
            )

          }

        })
        .catch(error => {

          console.warn(
            'Cultural audio pause failed:', error
          )

        })

    } else if (changed) {

      context.resume()
        .then(() => {

          if (
            this.context === context &&
            this.source &&
            !this.priorityPaused
          ) {

            console.info(
              '[AUDIO PRIORITY] Cultural audio resumed'
            )

          }

        })
        .catch(error => {

          console.warn(
            'Cultural audio resume failed:', error
          )

        })

    }

  }

  setVolume(value) {

    if (!Number.isFinite(value)) {
      return
    }

    this.volume = Math.max(
      0,
      Math.min(1, value)
    )

    if (this.gain && this.context) {

      this.gain.gain.setTargetAtTime(

        this.priorityPaused ? 0 : this.volume,

        this.context.currentTime,

        0.03

      )

    }

  }

  async play(audioFile, angle = 0, onEnded) {

    if (

      typeof audioFile !== 'string' ||

      !/^\/audio\/[a-z0-9-]+\.wav$/.test(audioFile)

    ) {

      throw new Error('Geçersiz ses dosyası.')

    }

    this.stop()

    const generation = this.generation

    try {

      this.setDirection(angle)

      const context = await this.initialize()

      if (generation !== this.generation) {
        return false
      }

      this.controller = new AbortController()

      const { bytes, source: audioSource } =
        await loadCulturalAudio(audioFile, {
          signal: this.controller.signal
        })

      if (generation !== this.generation) {
        return false
      }

      console.info(
        '[CULTURAL AUDIO] Source:',
        audioSource,
        audioFile
      )

      const buffer = await context.decodeAudioData(bytes)

      if (generation !== this.generation) {
        return false
      }

      if (buffer.numberOfChannels !== 1) {
        throw new Error(
          'Mekânsal ses için mono dosya bekleniyor.'
        )
      }

      if (generation !== this.generation) {
        return false
      }

      this.controller = null

      const source =
        context.createBufferSource()

      source.buffer = buffer

      source.connect(this.panner)

      this.source = source

      source.onended = () => {

        if (this.source !== source) {
          return
        }

        source.disconnect()

        this.source = null

        onEnded?.()

      }

      this.syncNavigationPriority(true)

      source.start(0)

      return true

    } catch (error) {

      if (generation !== this.generation) {
        return false
      }

      this.stop()

      throw error

    }

  }

  stop() {

    this.generation++

    this.priorityPaused = false

    if (this.controller) {

      this.controller.abort()

      this.controller = null

    }

    if (this.source) {

      this.source.onended = null

      try {

        this.source.stop()

      } catch {

        // Source may already have ended.

      }

      this.source.disconnect()

      this.source = null

    }

  }

  async close() {

    this.unsubscribePriority?.()

    this.unsubscribePriority = null

    this.stop()

    

    const context = this.context

    this.context = null

    this.panner = null

    this.gain = null

    if (context && context.state !== 'closed') {

      await context.close()

    }

  }

}