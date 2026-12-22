import { useEffect, useRef, useState } from 'react'

// Load the short mono clips only after the visitor opts in.
function loadSounds() {
  return {
    switch: new Audio('/sounds/switch.wav'),
    knob: new Audio('/sounds/knob.wav'),
    handle: new Audio('/sounds/handle.wav'),
    steam: new Audio('/sounds/steam.wav'),
    brew: new Audio('/sounds/brew.wav'),
    pour: new Audio('/sounds/pour.wav'),
  }
}

type Sounds = ReturnType<typeof loadSounds>
export type MachineSound = keyof Sounds
export type PlaySound = (effect: MachineSound) => void

export function useMachineSound() {
  const sounds = useRef<Sounds | null>(null)
  const [sound, setSound] = useState(false)

  function stopAll() {
    if (!sounds.current) return
    for (const clip of Object.values(sounds.current)) clip.pause()
  }

  useEffect(() => stopAll, [])

  function toggleSound() {
    if (sound) stopAll()
    else sounds.current ??= loadSounds()
    setSound(!sound)
  }

  function play(effect: MachineSound) {
    if (!sound || !sounds.current) return
    const clip = sounds.current[effect]
    clip.currentTime = 0
    // Muting mid-load or a browser playback restriction can reject play().
    void clip.play().catch(() => {})
  }

  return { sound, toggleSound, play }
}
