# KarmaanEO

KarmaanEO is Karmaan’s desktop fork of [Paseo](https://github.com/getpaseo/paseo), distributed for macOS Apple Silicon. Work with coding agents, files, terminals, diffs, pull requests and a browser in one workspace.

- [Build and setup](docs/karmaaneo.md)
- [Releases](https://github.com/northmanrnd/KarmaanEO/releases)
- [Report an issue](https://github.com/northmanrnd/KarmaanEO/issues)
- [Linear project](https://linear.app/karmaan/project/karmaaneo-15e9b8a2c1cb)
- [Branding audit and remaining upstream references](docs/whitelabel-audit.md)

## Installation and development

Follow the [fork runbook](docs/karmaaneo.md) to build a local arm64 app. A release entry may contain notes and source without an installable app. Upstream npm packages, container images and mobile downloads install Paseo; they do not install this fork.

Use the Node version in `.tool-versions`:

```sh
npm ci --no-audit --no-fund
npm run dev:desktop
```

Read [development](docs/development.md), [testing](docs/testing.md) and [QA](docs/qa.md) before changing the app. Development uses separate state and port 6768. Do not restart the packaged daemon on port 6767 while agents are running.

## Compatibility and upstream services

The app and executable are named KarmaanEO, with bundle ID `com.karmaan.karmaaneo`. The `paseo` CLI, `paseo:` URL scheme, `@getpaseo/*` packages, `PASEO_*` environment variables and existing state directories remain compatible with saved chats and integrations. Automatic upstream desktop updates are disabled.

Remote pairing, relay, plugin registry and Hub integrations retain upstream service destinations. The [branding audit](docs/whitelabel-audit.md) distinguishes these services from fork-owned UI. The inherited website, translated upstream READMEs and mobile/store configurations are not KarmaanEO distribution instructions.

## Repository

- `packages/app`: shared Expo client and desktop renderer
- `packages/desktop`: Electron wrapper
- `packages/server`: local daemon and agent lifecycle
- `packages/cli`: compatible `paseo` command-line interface
- `packages/relay`: relay transport
- `packages/website`: inherited upstream website

The fork default branch is `karmaaneo`; upstream `main` remains separate. See [fork history and maintenance](docs/karmaaneo.md).

## Attribution and license

KarmaanEO derives from Mohamed Boudra’s [Paseo](https://github.com/getpaseo/paseo) and the original My Paseo customization. Upstream history, authorship and notices are preserved. Licensed under [Apache-2.0](LICENSE).
