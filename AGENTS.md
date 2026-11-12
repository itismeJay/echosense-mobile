# Repository Guidelines

## Development Discipline

- Implement the smallest correct change for the stated objective. Reuse existing code and patterns; avoid unrelated refactors, speculative features, premature optimization, and new dependencies, files, abstractions, or documentation unless required.
- Inspect only relevant code with targeted searches and avoid repeated reads or unchanged commands. Run focused tests first and the broader suite only when the change warrants it.
- Keep diffs focused and preserve unrelated work. Never discard uncommitted changes or modify unrelated files.
- Preserve necessary security, privacy, authentication, validation, error handling, recovery behavior, and meaningful tests. Token or code reduction never justifies weakening them.
- Keep progress and final reports concise: state meaningful changes, tests, and genuine blockers. Stop when the requested result is implemented and verified.
- Never commit, push, merge, deploy, or modify production without explicit user approval.

## Project Structure & Module Organization

EchoSense is an Expo SDK 54 React Native app using TypeScript and Expo Router.

- `app/` contains file-based routes; `_layout.tsx` defines shared navigation, and dynamic routes use brackets (for example, `app/alert/[id].tsx`).
- `components/` contains reusable UI components.
- `lib/` contains API access, authentication, notification logic, shared types, constants, and presentation helpers.
- `tests/` contains Node test-runner suites for logic in `lib/`.
- `assets/` stores icons and notification sounds; `docs/` stores audit and readiness reports.

Keep screen orchestration in `app/`, reusable views in `components/`, and platform-independent logic in `lib/`.

## Build, Test, and Development Commands

- `npm ci` installs the exact dependency versions from `package-lock.json`.
- `npm start` starts the Expo development server.
- `npm run android`, `npm run ios`, or `npm run web` launches a platform target.
- `npm run typecheck` runs strict TypeScript checks without emitting files.
- `npm run lint` runs the Expo ESLint configuration.
- `npm test` runs all `tests/*.test.mjs` suites with Node's built-in test runner.
- `npx eas build --profile preview --platform android` creates an internal preview build when device-level notification testing is required.

## Coding Style & Naming Conventions

Use two-space indentation, single quotes, semicolons, and trailing commas where the existing formatter style permits. TypeScript is strict; avoid `any` and define shared domain models in `lib/types.ts`. Name React components and their files in PascalCase (`AlertCard.tsx`), hooks and functions in camelCase, and constants in `UPPER_SNAKE_CASE`. Prefer `StyleSheet.create` for styling and reuse design tokens from `lib/constants.ts`. Run lint and type checking before submitting changes.

## Testing Guidelines

Tests use `node:test` with `node:assert/strict`. Name files `<module>.test.mjs` and describe observable behavior in test names. Add focused tests for parsing, navigation, deduplication, notification safety, and malformed inputs. There is no enforced coverage threshold; every bug fix should include a regression test when practical.

## Commit & Pull Request Guidelines

Recent history follows Conventional Commit prefixes, primarily `feat:` and `fix:`. Write concise, imperative subjects such as `fix: reject malformed notification routes`. Keep commits scoped to one concern.

Pull requests should explain the user-facing change, list verification commands, and link relevant issues. Include screenshots or recordings for UI changes and note whether testing used Expo Go, a development client, or a physical device. Never commit credentials, access tokens, push tokens, or sensitive notification payload data.
