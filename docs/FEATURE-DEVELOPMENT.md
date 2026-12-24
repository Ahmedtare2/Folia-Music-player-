# Folia feature development guide

This guide is a practical entry point for adding features to Folia. `AGENTS.md` remains the authoritative source for repository rules; read the relevant skill before changing architecture, tests, or release behavior.

## 1. Start by locating the feature owner

Keep code for one feature together, with only small integration points elsewhere. Prefer the existing feature directory and extend its contract rather than adding another branch to a global entry point.

| Work area | Start here | Typical extension |
|---|---|---|
| Online music sources | `src/services/onlineMusic/omni.ts`, `sources/<source-id>/` | Add the provider in its source module and route discovery/playback through Omni. |
| Lyrics and providers | `src/utils/lyrics/providers/`, `src/services/` | Keep provider parsing separate from UI; preserve timed/word-level lyric data. |
| Local music library | `src/services/localMusicService.ts`, `src/services/android/` | Put platform-specific behavior in the platform adapter, not in a generic caller. |
| Playback and queues | `src/services/`, `src/stores/`, `src/components/app/playback/` | Keep queue/state transitions independently testable. |
| Player and mobile UI | `src/components/app/player-panel/`, `src/components/app/` | Keep page roots as composition; put UI regions and hooks beside the feature. |
| Visualizer modes | `src/components/visualizer/<mode>/` | Preserve the loader-discovered `entry.tsx` and `tuning.ts` file names. |
| Language | `src/i18n/locales/` | Add every user-facing string to all supported locales; do not hardcode UI text. |

## 2. Use the existing architecture boundaries

- Route online music requests through `src/services/onlineMusic/omni.ts`; do not call a source transport directly from a component.
- Keep service, store, type, and utility layers independent of `src/components/` at runtime.
- Put code that belongs to one provider, platform, visualizer, or feature in that feature's directory. Use shared `src/services/` or `src/utils/` only when at least two features genuinely share the implementation.
- Do not add new behavior to already-large files such as `src/App.tsx`, `src/services/localMusicService.ts`, or the mobile player shells. Extract a focused adjacent module and leave a small wiring point.
- Preserve existing persisted keys and public bridge contracts unless the change includes a migration and compatibility plan.
- Do not change generated files by hand. Change their source and run the repository generator.

## 3. Add tests with the behavior

| Change | Test expectation |
|---|---|
| Pure parsing, mapping, or validation | Vitest unit test beside the feature under `test/unit/`. |
| Queue, scheduling, concurrency, or async state machine | Add/update a formal model under `test/formal/` and register it in `dev/dedicatus/formalModels.mjs`. |
| Android native policy or Java logic | JUnit tests under `android/app/src/test/`. |
| SAF, Media3, permissions, or Android lifecycle behavior | Add device/instrumentation coverage where APIs require an Android runtime; a JVM unit test alone is not enough. |
| Browser-only layout, hit testing, or React timing | Playwright component test under `test/component/` with a probe in `dev/probes/`. |

Use fakes for storage and network access. Tests should not call real music providers or mutate a real library.

## 4. Minimum local verification

Run the smallest relevant test first, then the repository checks required by `AGENTS.md`:

```bash
npm run typecheck
npm run dedicatus
npm run lint:install
npm run lint
npm run test:unit -- <relevant-test-file>
npm run test:formal:changed
```

Before handing off a shared or release-critical change, also run the appropriate full formal suite and inspect every changed and untracked file. Android changes need an Android SDK build and real-device checks for SAF permissions, background playback, interruptions, and APK update installation.

## 5. Android release rules

- `package.json` is the source of the Android `versionName`.
- The Android `versionCode` is generated from SemVer plus the GitHub Actions run number (major version up to 21, minor and patch below 1000); never reset it on an update.
- Production release builds require the same permanent keystore and alias for the life of the installed app. Never generate a per-run fallback key.
- The Android manifest still permits cleartext traffic for user-configured LAN/self-hosted music servers and legacy provider compatibility. This patch narrows cleartext use inside the native lyric relay, but does not disable HTTP globally because that would break user-configured HTTP endpoints; a complete domain/private-network policy needs a separate compatibility audit.
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` belong in GitHub Actions repository secrets, not in the source ZIP or Git history.
- The import workflow intentionally does not replace `.github/workflows/`. Install the separately supplied companion workflow manually at `.github/workflows/import-and-build-android.yml` when it changes.

## 6. A good feature handoff

For each feature, include: user-visible behavior, affected platform(s), changed module/contract, error and cancellation behavior, persistence or migration impact, test coverage, commands run, and anything that still needs a real device. This makes the next feature easier to review and reduces regressions in playback and the local library.
