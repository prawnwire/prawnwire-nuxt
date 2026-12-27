import { fileURLToPath } from 'node:url'
import { loadNuxt } from '@nuxt/kit'
import { describe, expect, it } from 'vitest'
import module from '../src/module'

const load = async (overrides: Record<string, unknown>) =>
  loadNuxt({ cwd: fileURLToPath(new URL('./fixture', import.meta.url)), ready: true, overrides: { modules: [module], ...overrides } })

describe('the module', () => {
  it('puts its options in the server-only runtime config, with defaults', async () => {
    const nuxt = await load({ prawnwire: { webhookSecret: 'whsec_x', timeoutMs: 5000 } })
    try {
      expect(nuxt.options.runtimeConfig.prawnwire).toMatchObject({ apiKey: '', baseUrl: '', timeoutMs: 5000, webhookSecret: 'whsec_x', webhookToleranceSeconds: 300 })
      expect((nuxt.options.runtimeConfig.public as Record<string, unknown>).prawnwire).toBeUndefined()
    } finally {
      await nuxt.close()
    }
  })

  it('lets runtimeConfig.prawnwire win over the module options', async () => {
    const nuxt = await load({ prawnwire: { baseUrl: 'https://a.example/v1' }, runtimeConfig: { prawnwire: { baseUrl: 'https://b.example/v1' } } })
    try {
      expect(nuxt.options.runtimeConfig.prawnwire.baseUrl).toBe('https://b.example/v1')
    } finally {
      await nuxt.close()
    }
  })

  it('registers usePrawnwire and readPrawnwireWebhook as server imports only', async () => {
    const nuxt = await load({})
    try {
      // Other modules read and write many keys of the Nitro config: let them, and look at the imports only.
      const config: Record<string, any> = { imports: { imports: [] }, plugins: [], handlers: [], scanDirs: [] }
      const vivify = (target: Record<string, any>): Record<string, any> =>
        new Proxy(target, {
          get(object, key) {
            if (!(key in object)) object[key as string] = {}
            const value = object[key as string]
            return typeof value === 'object' && value !== null && !Array.isArray(value) ? vivify(value) : value
          },
        })
      await nuxt.callHook('nitro:config', vivify(config) as never)
      const names = (config.imports.imports as { name: string }[]).map((entry) => entry.name)
      expect(names).toEqual(expect.arrayContaining(['usePrawnwire', 'readPrawnwireWebhook']))
    } finally {
      await nuxt.close()
    }
  })

  it('refuses to start when the settings are in the public runtime config', async () => {
    await expect(load({ runtimeConfig: { public: { prawnwire: { apiKey: 'pw_live_x' } } } })).rejects.toThrow(/sent to every browser/)
  })
})
