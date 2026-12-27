import { Prawnwire } from 'prawnwire'
import type { H3Event } from 'h3'
import { useRuntimeConfig } from '#imports'

/** The server-only settings the module puts in the runtime config. */
export interface PrawnwireRuntimeConfig {
  /** The API key. Empty means: read `PRAWNWIRE_API_KEY` from the environment. */
  apiKey: string
  /** Empty means the production API. */
  baseUrl: string
  /** Milliseconds for one whole request. 0 means the library's default of 30 seconds. */
  timeoutMs: number
  /** The `whsec_` secret of a webhook endpoint. */
  webhookSecret: string
  /** How old a webhook signature may be, in seconds. */
  webhookToleranceSeconds: number
}

/** A client for these settings. Throws a `PrawnwireError` with code `missing_api_key` when there is no key. */
export function createPrawnwire(config: Pick<PrawnwireRuntimeConfig, 'apiKey' | 'baseUrl' | 'timeoutMs'>): Prawnwire {
  return new Prawnwire(config.apiKey || undefined, {
    baseUrl: config.baseUrl || undefined,
    timeoutMs: config.timeoutMs || undefined,
  })
}

const clients = new Map<string, Prawnwire>()

/**
 * The Prawnwire client of this server, built from the runtime config on first use and shared after that. Use it in
 * server routes and server utils only: the key never reaches the browser.
 *
 * @example
 * export default defineEventHandler(async (event) => {
 *   const { messageId } = await usePrawnwire(event).emails.send({ from: 'Ada <ada@example.com>', to: 'grace@example.org', subject: 'Hi', text: 'Hello' })
 *   return { messageId }
 * })
 */
export function usePrawnwire(event?: H3Event): Prawnwire {
  const config = useRuntimeConfig(event).prawnwire as PrawnwireRuntimeConfig
  const id = JSON.stringify([config.apiKey, config.baseUrl, config.timeoutMs])
  let client = clients.get(id)
  if (!client) {
    client = createPrawnwire(config)
    clients.set(id, client)
  }
  return client
}
