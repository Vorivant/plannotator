# The Vorivant fork of Plannotator

This repository is a fork of [backnotprop/plannotator](https://github.com/backnotprop/plannotator). It builds and publishes its own releases, so it installs, updates and gets new changes without waiting on upstream.

## What it adds

- **Native plan approval** (upstream issue #4237): opt in with `"planApproval": "native"` in `~/.plannotator/config.json` (or `PLANNOTATOR_PLAN_APPROVAL=native`), and Approve in Plannotator hands the plan on to Claude Code's own plan dialog.
- **`planView`** (upstream issue #4305, part 1): `"planView": "wide"` (or `"focus"`, `"edit"`) in `~/.plannotator/config.json` opens every plan review in that view.

Both are also offered upstream as pull requests.

## Install

In Claude Code, add this fork's marketplace and install the plugin, then restart Claude Code:

```
/plugin marketplace add Vorivant/plannotator
/plugin install plannotator@plannotator
```

(From a terminal: `claude plugin marketplace add Vorivant/plannotator` and `claude plugin install plannotator@plannotator --scope user`.)

That is the whole setup. On the first start without the `plannotator` program, the plugin starts this fork's installer in binary-only mode in the background and says so; on Windows, restart Claude Code once it finishes. Set `PLANNOTATOR_AUTO_INSTALL=0` to turn that off.

If upstream's marketplace is already added, remove it first with `claude plugin marketplace remove plannotator`: both are named `plannotator`.

For the full install (the extra skills and the other agents' integrations as well), run the installer yourself before adding the plugin:

```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.ps1 | iex
```

```bash
# macOS / Linux / WSL
curl -fsSL https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.sh | bash
```

## Updates

The update check reads this fork's releases, and Update now (or running the installer again) installs this fork's newest binary and updates the Claude Code plugin from this fork's marketplace. Nothing points at upstream's releases or installer; `tests/fork-distribution.test.ts` fails if a change does.

Differences from upstream's builds:

- Fork builds are not marked as upstream releases, so they send no anonymous daily usage ping to upstream's ping server, never ask you to star the repository, and fetch no launch announcements from plannotator.ai.
- No signed build provenance: `--verify-attestation` (or `verifyAttestation` in config.json) refuses fork releases.
- Docs and the website still describe and link upstream.

## Releasing

Releases are built by GitHub Actions (`.github/workflows/fork-release.yml`), which must be turned on for this repository once (the Actions tab).

1. Bump the version in the 12 version files (listed in `scripts/check-release-version.mjs`) to a number above both this fork's last release and upstream's version, and check them with `node scripts/check-release-version.mjs --tag vX.Y.Z`. Add the release notes as `.github/fork-release-notes/vX.Y.Z.md`, starting with `## What's New in vX.Y.Z` so the app's "What's new" shows them. Merge that to `main`.
2. Start the release: on the Actions tab, open **Fork release**, press **Run workflow** and run it on `main`. (Pushing an annotated tag `fork-vX.Y.Z` on that commit does the same, with the tag's message as the notes.)
3. The workflow builds the six binaries with their `.sha256` files, checks them, and publishes release `vX.Y.Z` here. Installs and updates pick it up from then on. A version that already has a release is refused, so bump first.

Never push a `v*` tag by hand: that would start upstream's release pipeline (`release.yml`).

## Taking upstream changes

Merge upstream's `main` into a branch, keep this fork's side wherever an install or update URL conflicts, run `bun test tests/fork-distribution.test.ts` and the update and install tests, then release as above with a version above upstream's.
