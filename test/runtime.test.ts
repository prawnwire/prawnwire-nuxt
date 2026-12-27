import { createHmac } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp, eventHandler, toNodeListener } from 'h3'
import { Prawnwire, PrawnwireError } from 'prawnwire'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPrawnwire, usePrawnwire } from '../src/runtime/server/utils/prawnwire'
import { readPrawnwireWebhook } from '../src/runtime/server/utils/webhook'
import { state } from './imports'
import { startMock, type Mock } from './mock-server'

const accepted = { To: 'grace@example.org', SubmittedAt: '2026-12-27T09:00:00.000Z', MessageID: 'msg-1', ErrorCode: 0, Message: 'OK' }
const settings = { apiKey: 'pw_test_nuxt', baseUrl: '', timeoutMs: 0, webhookSecret: 'whsec_nuxt_secret', webhookToleranceSeconds: 300 }

let mock: Mock
beforeEach(async () => {
  mock = await startMock(() => ({ body: accepted }))
  state.config = { prawnwire: { ...settings, baseUrl: mock.url } }
})
afterEach(async () => {
  await mock.close()
  delete process.env.PRAWNWIRE_API_KEY
})

describe('createPrawnwire', () => {
  it('builds a client from the settings and sends with the key', async () => {
    const client = createPrawnwire({ ...settings, baseUrl: mock.url })
    expect(client).toBeInstanceOf(Prawnwire)
    await client.emails.send({ from: 'Ada <ada@example.com>', to: 'grace@example.org', subject: 'Hi', text: 'Hello' })
    expect(mock.requests[0]?.headers.authorization).toBe('Bearer pw_test_nuxt')
  })

  it('sends with a template through the same client', async () => {
    const client = createPrawnwire({ ...settings, baseUrl: mock.url })
    await client.emails.sendWithTemplate({ from: 'Ada <ada@example.com>', to: 'grace@example.org', templateAlias: 'receipt', templateModel: { name: 'Grace' } })
    expect(mock.requests[0]).toMatchObject({ method: 'POST', url: '/v1/email/withTemplate' })
    expect(mock.requests[0]?.json).toMatchObject({ TemplateAlias: 'receipt', TemplateModel: { name: 'Grace' } })
  })

  it('reads PRAWNWIRE_API_KEY when the key setting is empty', async () => {
    process.env.PRAWNWIRE_API_KEY = 'pw_test_from_env'
    await createPrawnwire({ ...settings, apiKey: '', baseUrl: mock.url }).emails.send({ from: 'Ada <ada@example.com>', to: 'grace@example.org', subject: 'Hi', text: 'Hello' })
    expect(mock.requests[0]?.headers.authorization).toBe('Bearer pw_test_from_env')
  })

  it('fails with missing_api_key when there is no key at all', () => {
    expect(() => createPrawnwire({ ...settings, apiKey: '' })).toThrowError(expect.objectContaining({ code: 'missing_api_key' }))
    expect(PrawnwireError).toBeDefined()
  })
})

describe('usePrawnwire', () => {
  it('builds one client for the same settings and shares it', () => {
    expect(usePrawnwire()).toBe(usePrawnwire())
  })

  it('builds another client when the settings change', () => {
    const first = usePrawnwire()
    state.config = { prawnwire: { ...settings, apiKey: 'pw_test_other', baseUrl: mock.url } }
    expect(usePrawnwire()).not.toBe(first)
  })
})

describe('readPrawnwireWebhook', () => {
  let server: Server
  let url: string
  const sign = (body: string, secret = settings.webhookSecret, at = Math.floor(Date.now() / 1000)) =>
    `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${body}`).digest('hex')}`

  beforeEach(async () => {
    const app = createApp()
    app.use(
      '/hook',
      eventHandler(async (event) => ({ received: (await readPrawnwireWebhook<{ id: string }>(event)).id })),
    )
    app.use(
      '/other',
      eventHandler(async (event) => ({ received: (await readPrawnwireWebhook<{ id: string }>(event, { secret: 'whsec_other' })).id })),
    )
    server = createServer(toNodeListener(app))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())))

  const post = (path: string, body: string, signature?: string) =>
    fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(signature ? { 'prawnwire-signature': signature } : {}) }, body })

  it('returns the event of a request with a valid signature', async () => {
    const body = JSON.stringify({ id: 'evt_1', type: 'agent.message.received' })
    const response = await post('/hook', body, sign(body))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ received: 'evt_1' })
  })

  it('answers 401 for a missing, wrong or old signature, and for a body changed after signing', async () => {
    const body = JSON.stringify({ id: 'evt_2' })
    expect((await post('/hook', body)).status).toBe(401)
    expect((await post('/hook', body, sign(body, 'whsec_wrong'))).status).toBe(401)
    expect((await post('/hook', body, sign(body, settings.webhookSecret, Math.floor(Date.now() / 1000) - 3600))).status).toBe(401)
    expect((await post('/hook', JSON.stringify({ id: 'evt_3' }), sign(body))).status).toBe(401)
  })

  it('takes the secret of the route when it names one', async () => {
    const body = JSON.stringify({ id: 'evt_4' })
    expect((await post('/other', body, sign(body, 'whsec_other'))).status).toBe(200)
    expect((await post('/other', body, sign(body))).status).toBe(401)
  })

  it('fails closed with 500 when no secret is set', async () => {
    state.config = { prawnwire: { ...settings, webhookSecret: '' } }
    const body = JSON.stringify({ id: 'evt_5' })
    expect((await post('/hook', body, sign(body))).status).toBe(500)
  })
})
