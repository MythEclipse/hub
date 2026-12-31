## [1.8.1](https://github.com/MythEclipse/hub/compare/v1.8.0...v1.8.1) (2026-12-31)


### Bug Fixes

* **ui:** gate GSAP entrances on visibility and strengthen amber accents ([#41](https://github.com/MythEclipse/hub/issues/41)) ([d1bba05](https://github.com/MythEclipse/hub/commit/d1bba05a5c3d5ef027fda5a1628dd7b207b2dab9))

# [1.8.0](https://github.com/MythEclipse/hub/compare/v1.7.13...v1.8.0) (2026-12-31)


### Features

* **ui:** restore GSAP choreography and editorial depth in Signal Room ([#40](https://github.com/MythEclipse/hub/issues/40)) ([600fcb9](https://github.com/MythEclipse/hub/commit/600fcb93aea4f46bb959a30549f0f3d17e903858))

## [1.7.13](https://github.com/MythEclipse/hub/compare/v1.7.12...v1.7.13) (2026-12-31)


### Bug Fixes

* auto-fix code quality ([ce47bfd](https://github.com/MythEclipse/hub/commit/ce47bfd9f5100cac14b08e94196dd54fe6535353))

## [1.7.12](https://github.com/MythEclipse/hub/compare/v1.7.11...v1.7.12) (2026-12-31)

## [1.7.11](https://github.com/MythEclipse/hub/compare/v1.7.10...v1.7.11) (2026-12-30)


### Bug Fixes

* **deps:** override minimatch to 11.0.31 to clear GHSA-p9q2-3w37-w9wr ([5bbef46](https://github.com/MythEclipse/hub/commit/5bbef4683aa77390282fc9dde4a4ac8e0163275f))

## [1.7.10](https://github.com/MythEclipse/hub/compare/v1.7.9...v1.7.10) (2026-12-29)

## [1.7.9](https://github.com/MythEclipse/hub/compare/v1.7.8...v1.7.9) (2026-12-28)


### Bug Fixes

* auto-fix code quality ([e726a5e](https://github.com/MythEclipse/hub/commit/e726a5e5cf26c217cf7ec4581e1d64898d6aeca1))

## [1.7.8](https://github.com/MythEclipse/hub/compare/v1.7.7...v1.7.8) (2026-12-22)


### Bug Fixes

* **deps:** override minimatch to 11.0.21 to clear GHSA-c859-jr93-m5j4 ([8579f02](https://github.com/MythEclipse/hub/commit/8579f0285a042e6f1fc09490c953f0883bfacc80))

## [1.7.7](https://github.com/MythEclipse/hub/compare/v1.7.6...v1.7.7) (2026-12-21)


### Bug Fixes

* auto-fix code quality ([11bbadd](https://github.com/MythEclipse/hub/commit/11bbadd36cc4a1a07408f941eeac7829458ce13c))

## [1.7.6](https://github.com/MythEclipse/hub/compare/v1.7.5...v1.7.6) (2026-12-21)


### Bug Fixes

* auto-fix code quality ([90004a8](https://github.com/MythEclipse/hub/commit/90004a8fda1f622349650eb270895c6ad5c480d7))

## [1.7.5](https://github.com/MythEclipse/hub/compare/v1.7.4...v1.7.5) (2026-12-21)


### Bug Fixes

* **web:** stop requesting a missing per-page Vite entry ([#29](https://github.com/MythEclipse/hub/issues/29)) ([47cf28b](https://github.com/MythEclipse/hub/commit/47cf28b55fe018246309359fcc0c54a3238f3604))

## [1.7.4](https://github.com/MythEclipse/hub/compare/v1.7.3...v1.7.4) (2026-12-21)


### Bug Fixes

* **deploy:** keep build scratch on disk and fix error trap ([#28](https://github.com/MythEclipse/hub/issues/28)) ([3d3cb33](https://github.com/MythEclipse/hub/commit/3d3cb330af307c7fbc0712ae135ece09a5f11370))

## [1.7.3](https://github.com/MythEclipse/hub/compare/v1.7.2...v1.7.3) (2026-12-21)


### Bug Fixes

* **ci:** build frontend before rust tests and install unit on deploy ([#27](https://github.com/MythEclipse/hub/issues/27)) ([2b1b587](https://github.com/MythEclipse/hub/commit/2b1b587a3cf249297548fd2cca9a5bf87926908e))

## [1.7.2](https://github.com/MythEclipse/hub/compare/v1.7.1...v1.7.2) (2026-12-21)


### Bug Fixes

* include package-lock.json in release assets ([#26](https://github.com/MythEclipse/hub/issues/26)) ([56da87e](https://github.com/MythEclipse/hub/commit/56da87ea152630bf5e794b714a3149338e7ffb25))

## [1.7.1](https://github.com/MythEclipse/hub/compare/v1.7.0...v1.7.1) (2026-12-21)


### Bug Fixes

* sync package-lock.json version in bump-version.mjs ([#25](https://github.com/MythEclipse/hub/issues/25)) ([950d70b](https://github.com/MythEclipse/hub/commit/950d70b6397300ca5505c575b208d88aaa96aa46))

# [1.7.0](https://github.com/MythEclipse/hub/compare/v1.6.2...v1.7.0) (2026-12-21)


### Bug Fixes

* bind Vite to loopback and set package name ([#22](https://github.com/MythEclipse/hub/issues/22)) ([e13b756](https://github.com/MythEclipse/hub/commit/e13b7564dd97d92551c3c383789501f855afd94b))


### Features

* migrate hub to Laravel for Rust ([#19](https://github.com/MythEclipse/hub/issues/19)) ([553e124](https://github.com/MythEclipse/hub/commit/553e1240d4f5c1a5588f1cfcc14b6e15462fc643))

## Unreleased


### Features

* migrate hub to a Laravel for Rust application with Inertia + React pages, porting the dashboard, SEO, tests, Docker and deploy configuration


### Bug Fixes

* bind the Vite dev server to 127.0.0.1:5173 and name the package so npm install keeps package-lock.json stable


### Bug Fixes

* sync package-lock.json version in bump-version.mjs
* include package-lock.json in semantic-release commit assets
* build frontend assets before Rust tests in CI and deploy workflows, and install deploy/hub.service during deploy
* use the release directory as TMPDIR during deploy builds and fix the deploy error trap
* load only the app Vite entry in the layout to stop missing per-page manifest warnings

## [1.6.2](https://github.com/MythEclipse/hub/compare/v1.6.1...v1.6.2) (2026-12-21)

## [1.6.1](https://github.com/MythEclipse/hub/compare/v1.6.0...v1.6.1) (2026-12-19)


### Bug Fixes

* **web:** cache-bust favicon links and set static cache-control headers ([4e8d14c](https://github.com/MythEclipse/hub/commit/4e8d14c652f1eee26c575b76fc66ccef48fcae44))

# [1.6.0](https://github.com/MythEclipse/hub/compare/v1.5.0...v1.6.0) (2026-12-19)


### Features

* **branding:** overhaul pixel-art brand identity and localized SEO ([dba64e5](https://github.com/MythEclipse/hub/commit/dba64e53a2e9337956dff872c1f1531803218a42))

# [1.5.0](https://github.com/MythEclipse/hub/compare/v1.4.0...v1.5.0) (2026-12-19)


### Features

* **web:** rebuild frontend in the Signal Room theme ([7fc7a94](https://github.com/MythEclipse/hub/commit/7fc7a948d065f651157f1ea99284fe94539add48))

# [1.4.0](https://github.com/MythEclipse/hub/compare/v1.3.1...v1.4.0) (2026-12-19)


### Features

* **portfolio:** replace ZeaVis Edu with GitFerrum ([7fbc05f](https://github.com/MythEclipse/hub/commit/7fbc05f7efb346c56365bebd4ff595eabcfb082a))

## [1.3.1](https://github.com/MythEclipse/hub/compare/v1.3.0...v1.3.1) (2026-12-18)

# [1.3.0](https://github.com/MythEclipse/hub/compare/v1.2.1...v1.3.0) (2026-12-15)


### Features

* **portfolio:** move ZeaVis Edu to the bottom of the project list ([8448c90](https://github.com/MythEclipse/hub/commit/8448c903a5b72e66a5b3b34935846262591b1127))

## [1.2.1](https://github.com/MythEclipse/hub/compare/v1.2.0...v1.2.1) (2026-12-14)


### Bug Fixes

* auto-fix code quality ([407c761](https://github.com/MythEclipse/hub/commit/407c761cd307f2a332e3464655cf4e6df91e7daa))

# [1.2.0](https://github.com/MythEclipse/hub/compare/v1.1.4...v1.2.0) (2026-12-03)


### Features

* **portfolio:** remove MCPedia from the project ledger ([6d0a984](https://github.com/MythEclipse/hub/commit/6d0a98445dea39c46e10b925b74ab443336e1405))

## [1.1.4](https://github.com/MythEclipse/hub/compare/v1.1.3...v1.1.4) (2026-11-20)


### Bug Fixes

* **portfolio:** update GitHub link to reflect new username ([2bf3b41](https://github.com/MythEclipse/hub/commit/2bf3b4111f870a36ac1a26684868f192f21c5132))

## [1.1.3](https://github.com/MythEclipse/hub/compare/v1.1.2...v1.1.3) (2026-11-20)

## [1.1.2](https://github.com/MythEclipse/hub/compare/v1.1.1...v1.1.2) (2026-11-20)


### Bug Fixes

* **dashboard:** report the host's services again, and ship the public key ([2e2a9b0](https://github.com/MythEclipse/hub/commit/2e2a9b0432fdd7343588624fa03438723051e917))

## [1.1.1](https://github.com/MythEclipse/hub/compare/v1.1.0...v1.1.1) (2026-11-20)


### Bug Fixes

* **docs:** format README and DESIGN so `pnpm lint` passes again ([1d6e07f](https://github.com/MythEclipse/hub/commit/1d6e07f867b5f99d1a5ad9bb8e360160edbd424c))

# [1.1.0](https://github.com/MythEclipse/hub/compare/v1.0.19...v1.1.0) (2026-11-20)


### Features

* **dashboard:** probe the 9router live and publish its credentials ([68182d8](https://github.com/MythEclipse/hub/commit/68182d8cc4702f9b25793eddfc24f4c3df785efb))

## [1.0.19](https://github.com/MythEclipse/hub/compare/v1.0.18...v1.0.19) (2026-11-05)


### Bug Fixes

* **deps:** stop the auto-merge gate reading its own check run ([8db8018](https://github.com/MythEclipse/hub/commit/8db8018dc12eb5588edb823d8564abcffd9fe6ec))

## [1.0.18](https://github.com/MythEclipse/hub/compare/v1.0.17...v1.0.18) (2026-11-01)


### Bug Fixes

* **deploy:** fetch the deploy ref from MythEclipse ([3e55a25](https://github.com/MythEclipse/hub/commit/3e55a25c09eba5a7a1363f6c417eb504b1ff8595))

## [1.0.17](https://github.com/MythEclipse/hub/compare/v1.0.16...v1.0.17) (2026-11-01)

## [1.0.16](https://github.com/asepharyana/hub/compare/v1.0.15...v1.0.16) (2026-10-30)


### Bug Fixes

* auto-fix code quality ([6562672](https://github.com/asepharyana/hub/commit/6562672086410d4037a445099d0a1ad230829efc))

## [1.0.15](https://github.com/asepharyana/hub/compare/v1.0.14...v1.0.15) (2026-10-27)

## [1.0.14](https://github.com/asepharyana/hub/compare/v1.0.13...v1.0.14) (2026-10-26)


### Bug Fixes

* auto-fix code quality ([3187254](https://github.com/asepharyana/hub/commit/3187254e83e0c82786088c1082024f873e6301e8))
* **deps:** move @moonrepo/cli to 2.6.4 — 2.6.3 never shipped its platform binaries ([a92bd1b](https://github.com/asepharyana/hub/commit/a92bd1bfa2aef13c5c9be79d1eecd1926a33778e))

## [1.0.13](https://github.com/asepharyana/hub/compare/v1.0.12...v1.0.13) (2026-10-23)

### Bug Fixes

- auto-fix code quality ([dcbd5a7](https://github.com/asepharyana/hub/commit/dcbd5a79db48635f7531910ed69803cf0c273354))

## [1.0.12](https://github.com/asepharyana/hub/compare/v1.0.11...v1.0.12) (2026-10-22)

### Bug Fixes

- auto-fix code quality ([e8f3d02](https://github.com/asepharyana/hub/commit/e8f3d026085d6ef978218ee3b4c59df60402daeb))

## [1.0.11](https://github.com/asepharyana/hub/compare/v1.0.10...v1.0.11) (2026-10-19)

### Bug Fixes

- auto-fix code quality [skip ci] ([022370b](https://github.com/asepharyana/hub/commit/022370b3aae5e7ec776ce34ce844a84f39bbd824))
- auto-fix code quality [skip ci] ([6ce7e98](https://github.com/asepharyana/hub/commit/6ce7e985644b279631f209b2c8bc7fc283ad7103))
- auto-fix code quality [skip ci] ([fdc9709](https://github.com/asepharyana/hub/commit/fdc9709863ffa3333f5073152d45008fe6dc3cc6))

## [1.0.10](https://github.com/asepharyana/hub/compare/v1.0.9...v1.0.10) (2026-10-19)

### Bug Fixes

- auto-fix code quality [skip ci] ([954503f](https://github.com/asepharyana/hub/commit/954503fe44e369ce42dbb25a6cde2d8617ce9d4d))
- auto-fix code quality [skip ci] ([ca77130](https://github.com/asepharyana/hub/commit/ca77130408f335f89f79bb3b025497094d5e94c7))

## [1.0.9](https://github.com/asepharyana/hub/compare/v1.0.8...v1.0.9) (2026-10-17)

### Bug Fixes

- **lint:** migrate biome config to 2.5.15 and reformat — the Lint gate has been red ([a26615e](https://github.com/asepharyana/hub/commit/a26615e22da9ee5ef9e3c5facd324d06012ad6cf))

## [1.0.8](https://github.com/asepharyana/hub/compare/v1.0.7...v1.0.8) (2026-10-17)

### Bug Fixes

- **ci:** gate deploy on github.ref, not event_name — a dispatch can target a branch ([df2a362](https://github.com/asepharyana/hub/commit/df2a362940d698b36d26637b60ec3c79ca84592a))

## [1.0.7](https://github.com/asepharyana/hub/compare/v1.0.6...v1.0.7) (2026-10-16)

### Bug Fixes

- auto-fix code quality [skip ci] ([642d278](https://github.com/asepharyana/hub/commit/642d278d227c0f09c3a50b3c1d1a61b88b9593ab))
- auto-fix code quality [skip ci] ([fcc6306](https://github.com/asepharyana/hub/commit/fcc63065aa306e9f930ae51ccd87dd4c64525bd2))

## [1.0.6](https://github.com/asepharyana/hub/compare/v1.0.5...v1.0.6) (2026-10-15)

### Bug Fixes

- auto-fix code quality [skip ci] ([7fa6fe0](https://github.com/asepharyana/hub/commit/7fa6fe0aff2d74b912bca5d3de34cb288bc378d7))

## [1.0.5](https://github.com/asepharyana/hub/compare/v1.0.4...v1.0.5) (2026-10-15)

### Bug Fixes

- auto-fix code quality [skip ci] ([5a0d31b](https://github.com/asepharyana/hub/commit/5a0d31bd610a2c8291757038ad2f5d463043623f))

## [1.0.4](https://github.com/asepharyana/hub/compare/v1.0.3...v1.0.4) (2026-10-14)

### Bug Fixes

- auto-fix code quality [skip ci] ([1f85df6](https://github.com/asepharyana/hub/commit/1f85df68e612d3328a0fb2ff18b63a3667cb6957))
- auto-fix code quality [skip ci] ([5a59650](https://github.com/asepharyana/hub/commit/5a59650a413cbb95f60e0094c762a300ca2093fe))

## [1.0.3](https://github.com/asepharyana/hub/compare/v1.0.2...v1.0.3) (2026-10-14)

### Bug Fixes

- auto-fix code quality [skip ci] ([e33c29f](https://github.com/asepharyana/hub/commit/e33c29fbd9f503465cc319f7e47f2b2f72350269))

## [1.0.2](https://github.com/asepharyana/hub/compare/v1.0.1...v1.0.2) (2026-10-14)

## [1.0.1](https://github.com/asepharyana/hub/compare/v1.0.0...v1.0.1) (2026-10-14)

### Bug Fixes

- make the hub image actually build and run ([7c9da8c](https://github.com/asepharyana/hub/commit/7c9da8cd0dbd19d02e29ee101db884875cfcc76e))

# 1.0.0 (2026-10-14)

### Bug Fixes

- auto-fix code quality [skip ci] ([7c15efd](https://github.com/asepharyana/hub/commit/7c15efd2db8fd9c65ecd2e55189dffe2d2d73946))
- auto-fix code quality [skip ci] ([b00ade6](https://github.com/asepharyana/hub/commit/b00ade6c2163b63a4f0ab628121168e515062dc0))
- auto-fix code quality [skip ci] ([85c38d7](https://github.com/asepharyana/hub/commit/85c38d72b03081d6fcbfe17e68e16927a2d08634))
- correct Traefik latency metric name ([d793ebf](https://github.com/asepharyana/hub/commit/d793ebf9b41fa1c9f9453438ccdae76b09eeb4f5))
- **dashboard:** real error rate from llm_api_errors_total ([a90d0c4](https://github.com/asepharyana/hub/commit/a90d0c43336a5f000b5856003d2293c420e7d595))
- **dashboard:** replace Docker/Jaeger with systemd + local Prometheus ([f35edb0](https://github.com/asepharyana/hub/commit/f35edb00d72675e7f41bdf8f3b54a17e1a241d1a))
- **infra:** disable Next image disk cache for read-only Nix store ([6829c7e](https://github.com/asepharyana/hub/commit/6829c7efe2a735d249f5135bff4a0fc28411a295))
- pin TypeScript to 5.9.3 and ignore TS updates in dependabot ([04428ee](https://github.com/asepharyana/hub/commit/04428eedc296efdf24f698104aa36af85e60eece))
- promRange type error — optional chaining ([f0bbd13](https://github.com/asepharyana/hub/commit/f0bbd13be990f8e0b94f045ac5fefbd6eeb7454e))
- sync bun.lock to package.json (dependabot compatibility) ([eb7b8a1](https://github.com/asepharyana/hub/commit/eb7b8a12fdd4955b4f0b918f4a76bfd449614b29))


### Features

- add dependabot auto-merge workflow ([d3ae61b](https://github.com/asepharyana/hub/commit/d3ae61b0c556a1eca2b5dc5f6bc810c660f0eccb))
- add system dashboard (Go monitoring app) ([91896b8](https://github.com/asepharyana/hub/commit/91896b8fdf496b7c02dc1b82b4a96dcde98ca70c))
- add Traefik metrics to dashboard API and sparkline charts ([d14ed70](https://github.com/asepharyana/hub/commit/d14ed702404f846031040feefdb0a5d9474ebfda))
- add UI components for skeleton, slider, sonner, spinner, switch, table, tabs, textarea, toggle group, toggle, tooltip, and mobile hook ([18bf58b](https://github.com/asepharyana/hub/commit/18bf58be1a6c3992ac94ad0101b3a99c0acce08a))
- **dashboard:** LLM Inference card with live llm-api metrics ([62966fd](https://github.com/asepharyana/hub/commit/62966fd7cf457982a0fc3b55198f93e50fab6194))
- enhance dashboard components with framer-motion animations ([22cdc2e](https://github.com/asepharyana/hub/commit/22cdc2e84bc0d41a57d191c8cad0d43ccad57043))
- initial hub app setup ([30bca07](https://github.com/asepharyana/hub/commit/30bca07cdde3322ee0885a4e807e4aa04fc26d94))
- rewrite dashboard as Next.js pages ([72f4759](https://github.com/asepharyana/hub/commit/72f4759f8bc11d6bc6fffac63ea9b56074f2fc2d))
- update dependabot config ([0de569c](https://github.com/asepharyana/hub/commit/0de569cff475f5c1c19620d9358f96951def8e3a))
- update dependabot config ([ac5ca40](https://github.com/asepharyana/hub/commit/ac5ca405dda46b1174909fa3f55bb3ca7a434d3d))
- update dependencies and add new UI components ([c31e087](https://github.com/asepharyana/hub/commit/c31e0876754ca59b80d676b3d6c6ee309c1d4495))
- update global styles and layout with new font and theme support; enhance dashboard header with theme toggle ([4dbaba7](https://github.com/asepharyana/hub/commit/4dbaba75293eefc61833fe8fbf79f0e389a695c4))
- update layout and page components with personalized content and new UI structure ([e529e8c](https://github.com/asepharyana/hub/commit/e529e8c2e6ab1491350c04c27e217b48efe8ac14))
- update linter rules and improve code structure ([e528b6a](https://github.com/asepharyana/hub/commit/e528b6a7260ac5229de5c3ba421c32359f5460c5))

# Changelog

All notable changes to hub are documented here.
Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
and are derived automatically from
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
