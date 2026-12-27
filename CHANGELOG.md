# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the package follows
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-27

### Changed

- Published from CI with npm provenance. The package contents are the same as 0.1.0.
- `npm publish` builds the module in `prepack`, including the Nuxt type generation, so a fresh clone packs the full
  runtime. The development stub moved to `dev:prepare`.

## [0.1.0] - 2026-12-27

### Added

- The `@prawnwire/nuxt` module: `usePrawnwire(event?)`, a shared `prawnwire` client for server routes and server utils, and
  `readPrawnwireWebhook(event)`, which checks the signature of a webhook on its raw body and returns the event.
- Settings under `prawnwire` in nuxt.config (`apiKey`, `baseUrl`, `timeoutMs`, `webhookSecret`, `webhookToleranceSeconds`), kept in the
  server-only runtime config. `NUXT_PRAWNWIRE_API_KEY` and `PRAWNWIRE_API_KEY` set the key from the environment.
- The module refuses to start when `runtimeConfig.public.prawnwire` is set, so a key cannot be sent to browsers by mistake.
