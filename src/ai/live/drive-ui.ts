/**
 * Lightweight event bus for Perfox `drive_ui` directives returned by a live AI proxy. Keeps `src/ai/` decoupled from
 * React Router while allowing `AppShell` to execute navigation, panel, and toast directives safely.
 */
export type DriveUIAction =
  | { kind: 'navigate'; to: string }
  | { kind: 'openAiPanel' }
  | { kind: 'toast'; message: string; tone?: 'success' | 'error' }

type Listener = (action: DriveUIAction) => void
const listeners = new Set<Listener>()

export function subscribeDriveUI(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function dispatchDriveUI(actions: DriveUIAction[] | undefined): void {
  if (!Array.isArray(actions)) return
  for (const a of actions) {
    if (!a || typeof a !== 'object') continue
    listeners.forEach((fn) => fn(a))
  }
}
