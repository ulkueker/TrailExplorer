let activeToken = null

let sequence = 0

const listeners = new Set()

export function isNavigationSpeaking() {

  return activeToken !== null

}

function notifyListeners() {

  for (const listener of listeners) {

    try {

      listener(isNavigationSpeaking())

    } catch (error) {

      console.warn('Audio priority listener:', error)

    }

  }

}

export function beginNavigationSpeech() {

  const wasActive = isNavigationSpeaking()

  activeToken = ++sequence

  if (!wasActive) {
    notifyListeners()
  }

  return activeToken

}

export function finishNavigationSpeech(token) {

  if (activeToken !== token) {
    return false
  }

  clearNavigationSpeech()

  return true

}

export function clearNavigationSpeech() {

  if (activeToken === null) return

  activeToken = null

  notifyListeners()

}

export function subscribeAudioPriority(listener) {

  listeners.add(listener)

  return () => listeners.delete(listener)

}