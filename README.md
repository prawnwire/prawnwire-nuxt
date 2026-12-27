# @prawnwire/nuxt

Nuxt module for the [Prawnwire](https://prawnwire.com) email API. It gives your server routes a shared
[`prawnwire`](https://www.npmjs.com/package/prawnwire) client, `usePrawnwire()`, and a helper that checks the signature of
Prawnwire webhooks on the raw request body.

The API key stays on the server. The module keeps its settings in the server-only runtime config, auto-imports its helpers into
server code only, and refuses to start when the settings are in `runtimeConfig.public`.

Works with Nuxt 3.10 and newer, on Node 18 and newer.

```sh
npm install @prawnwire/nuxt prawnwire
# or: pnpm add @prawnwire/nuxt prawnwire
```

## Register the module

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@prawnwire/nuxt'],
  prawnwire: {
    webhookSecret: '', // set NUXT_PRAWNWIRE_WEBHOOK_SECRET in the environment
  },
})
```

Put the key in the environment, not in nuxt.config: `NUXT_PRAWNWIRE_API_KEY=pw_live_...`, or `PRAWNWIRE_API_KEY`, which the
`prawnwire` client reads itself. A key in nuxt.config is built into the server output, and the module warns about it.

| Setting | Environment variable | Default |
|---|---|---|
| `apiKey` | `NUXT_PRAWNWIRE_API_KEY`, then `PRAWNWIRE_API_KEY` | none: the client throws `missing_api_key` |
| `baseUrl` | `NUXT_PRAWNWIRE_BASE_URL` | `https://api.prawnwire.com/v1` |
| `timeoutMs` | `NUXT_PRAWNWIRE_TIMEOUT_MS` | 30000 |
| `webhookSecret` | `NUXT_PRAWNWIRE_WEBHOOK_SECRET` | none: webhook routes answer 500 |
| `webhookToleranceSeconds` | `NUXT_PRAWNWIRE_WEBHOOK_TOLERANCE_SECONDS` | 300 |

## Send

```ts
// server/api/welcome.post.ts
export default defineEventHandler(async (event) => {
  const { to } = await readBody<{ to: string }>(event)
  const { messageId } = await usePrawnwire(event).emails.send({
    from: 'Ada <ada@example.com>',
    to,
    subject: 'Welcome',
    text: 'Hi, welcome aboard.',
  })
  return { id: messageId }
})
```

`usePrawnwire(event?)` returns the `Prawnwire` client with every resource: `emails`, `templates`, `contacts`, `events`, `campaigns`,
`agentMailboxes` and the rest. It builds the client once and shares it. It is only available in server code.

## Send with a template

```ts
await usePrawnwire(event).emails.sendWithTemplate({
  from: 'Northwind <billing@example.com>',
  to: 'ada@example.com',
  templateAlias: 'receipt', // or templateId: 7
  templateModel: { name: 'Ada', receipt_id: 'R-7' },
})
```

The keys of `templateModel` are yours and are never renamed. See the [prawnwire package](https://github.com/prawnwire/prawnwire-node#readme)
for templates, events and the rest of the API.

## Verify webhooks

```ts
// server/api/webhooks/prawnwire.post.ts
export default defineEventHandler(async (event) => {
  const webhook = await readPrawnwireWebhook(event) // 401 when the signature is not valid
  // webhook.id is the same on every retry: keep the ids you handled and ignore one you have seen
  return { received: webhook.id }
})
```

`readPrawnwireWebhook(event, { secret, toleranceSeconds })` takes the secret of one route when it names one, which is how you serve
Newsletters hooks and agent webhooks, each with its own secret, in one application. It fails closed: a missing or wrong signature
is 401, and a route with no secret answers 500 and never lets a request through.

## Tests of your own code

`usePrawnwire` reads the runtime config, so in a test set `runtimeConfig.prawnwire.baseUrl` to a local server, or mock
`usePrawnwire` with your test tool of choice.

## For maintainers

`pnpm test` runs the tests (vitest, against a local server). `pnpm build` builds the module with `@nuxt/module-builder`. The dev dependency
`prawnwire` is a packed copy of the Node library from beside this checkout (`pnpm pack` in prawnwire-node). A release is a
`v<version>` tag.

## License

MIT
