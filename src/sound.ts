import { useSyncExternalStore } from 'react'

// One sound preference shared by the Toolkit and the Career Reel. It always starts off.
let on = false
const listeners = new Set<() => void>()
export function setSound(value: boolean) {
  on = value
  listeners.forEach((l) => l())
}
export function useSound(): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => on,
  )
  return [value, setSound]
}
