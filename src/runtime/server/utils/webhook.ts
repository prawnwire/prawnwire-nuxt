import { createError, getRequestHeader, readRawBody } from 'h3'
import type { H3Event } from 'h3'
import { webhooks } from 'prawnwire'
import type { WebhookEvent } from 'prawnwire'
import { useRuntimeConfig } from '#imports'
import type { PrawnwireRuntimeConfig } from './prawnwire'

export interface ReadWebhookOptions {
  /** The `whsec_` secret of this endpoint. Defaults to `webhookSecret` of the module. */
  secret?: string
  /** Defaults to `webhookToleranceSeconds` of the module, 300. */
  toleranceSeconds?: number
}

/**
 * Check the `Prawnwire-Signature` of a webhook request on its raw body and return the event. Answers 401 for a missing, wrong
 * or old signature, and 500 when no secret is set: it fails closed.
 *
 * @example
 * export default defineEventHandler(async (event) => {
 *   const webhook = await readPrawnwireWebhook(event)
 *   // webhook.id is the same on every retry: keep the ids you handled and ignore one you have seen
 *   return { received: webhook.id }
 * })
 */
export async function readPrawnwireWebhook<T = WebhookEvent>(event: H3Event, options: ReadWebhookOptions = {}): Promise<T> {
  const config = useRuntimeConfig(event).prawnwire as PrawnwireRuntimeConfig
  const secret = options.secret ?? config.webhookSecret
  if (!secret) {
    throw createError({ statusCode: 500, statusMessage: 'The webhook secret is not set.' })
  }
  const body = await readRawBody(event, 'utf8')
  const header = getRequestHeader(event, 'prawnwire-signature')
  const toleranceSeconds = options.toleranceSeconds ?? config.webhookToleranceSeconds
  if (!body || !header || !webhooks.verifySignature(body, header, secret, { toleranceSeconds })) {
    throw createError({ statusCode: 401, statusMessage: 'The webhook signature is not valid.' })
  }
  try {
    return JSON.parse(body) as T
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'The webhook body is not JSON.' })
  }
}
