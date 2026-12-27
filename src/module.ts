import { addServerImports, createResolver, defineNuxtModule, useLogger } from '@nuxt/kit'
import { defu } from 'defu'
import type { PrawnwireRuntimeConfig } from './runtime/server/utils/prawnwire'

/** What you can set under `prawnwire` in nuxt.config. Everything lands in the server-only runtime config. */
export type ModuleOptions = Partial<PrawnwireRuntimeConfig>

declare module 'nuxt/schema' {
  interface RuntimeConfig {
    prawnwire: PrawnwireRuntimeConfig
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@prawnwire/nuxt',
    configKey: 'prawnwire',
    compatibility: { nuxt: '>=3.10.0' },
  },
  defaults: {},
  setup(options, nuxt) {
    const logger = useLogger('prawnwire')

    // The runtime config under `public` is sent to every browser. A key there would be public.
    if ((nuxt.options.runtimeConfig.public as Record<string, unknown>).prawnwire !== undefined) {
      throw new Error('@prawnwire/nuxt: runtimeConfig.public.prawnwire would be sent to every browser. Set the options under prawnwire or runtimeConfig.prawnwire instead.')
    }
    if (options.apiKey) {
      logger.warn('An API key in nuxt.config is built into the server output. Set NUXT_PRAWNWIRE_API_KEY or PRAWNWIRE_API_KEY in the environment instead.')
    }

    // Settings in runtimeConfig.prawnwire win over the module options. NUXT_PRAWNWIRE_API_KEY and the like override both at run time.
    nuxt.options.runtimeConfig.prawnwire = defu(nuxt.options.runtimeConfig.prawnwire, options, {
      apiKey: '',
      baseUrl: '',
      timeoutMs: 0,
      webhookSecret: '',
      webhookToleranceSeconds: 300,
    })

    // Auto-imports for server routes and server utils only. Client code cannot import them.
    const resolver = createResolver(import.meta.url)
    addServerImports([
      { name: 'usePrawnwire', from: resolver.resolve('./runtime/server/utils/prawnwire') },
      { name: 'readPrawnwireWebhook', from: resolver.resolve('./runtime/server/utils/webhook') },
    ])
  },
})
