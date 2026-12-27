import type { H3Event } from 'h3'

/** The runtime config the helpers see in a test. Nitro provides the real `useRuntimeConfig`. */
export const state: { config: Record<string, unknown> } = { config: {} }

export function useRuntimeConfig(_event?: H3Event): Record<string, unknown> {
  return state.config
}
