#!/usr/bin/env bash
# Usage: ./release.sh [patch|minor|major|X.Y.Z]
# Bumps version, generates changelog, commits, tags, and builds a signed .dmg.
#
# Seeded from Helm's release pipeline. Requires sign.sh (gitignored) with the
# Apple signing credentials filled in — see SIGNING.md.

set -e

BUMP=${1:-patch}

if [[ ! "$BUMP" =~ ^(patch|minor|major|[0-9]+\.[0-9]+\.[0-9]+)$ ]]; then
  echo "Usage: $0 [patch|minor|major|X.Y.Z]"
  exit 1
fi

# Load signing credentials — abort if missing to prevent unsigned builds
if [[ -f ./sign.sh ]]; then
  source ./sign.sh
else
  echo "✗ sign.sh not found — aborting. Create sign.sh with Apple signing credentials."
  echo "  See SIGNING.md for the fields to fill in."
  exit 1
fi

# Tauri only signs AND notarizes when every one of these is set; a partial
# sign.sh produces a build Gatekeeper rejects on other machines. Fail loudly.
MISSING=()
for VAR in APPLE_SIGNING_IDENTITY APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID; do
  [[ -n "${!VAR:-}" ]] || MISSING+=("$VAR")
done
if (( ${#MISSING[@]} > 0 )); then
  echo "✗ sign.sh did not export: ${MISSING[*]} — aborting."
  echo "  All four are required for signing + notarization. See SIGNING.md."
  exit 1
fi

if ! security find-identity -v -p codesigning | grep -qF "$APPLE_SIGNING_IDENTITY"; then
  echo "✗ Signing identity not found in keychain: $APPLE_SIGNING_IDENTITY"
  echo "  Install the Developer ID Application certificate in your login keychain."
  exit 1
fi

echo "→ Signing credentials OK ($APPLE_SIGNING_IDENTITY)"

# Bump package.json and capture the new version
NEW_VERSION=$(npm version "$BUMP" --no-git-tag-version | sed 's/^v//')
TODAY=$(date +%Y-%m-%d)

echo "→ Bumping to $NEW_VERSION"

# Sync tauri.conf.json
sed -i '' "s/\"version\": \".*\"/\"version\": \"$NEW_VERSION\"/" src-tauri/tauri.conf.json

# Sync Cargo.toml (first occurrence — the [package] version)
awk -v ver="$NEW_VERSION" 'done { print; next } /^version = "/ { sub(/^version = ".*"/, "version = \"" ver "\""); done=1 } { print }' src-tauri/Cargo.toml > src-tauri/Cargo.toml.tmp && mv src-tauri/Cargo.toml.tmp src-tauri/Cargo.toml

# Generate changelog from commits since last tag
LAST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
if [[ -n "$LAST_TAG" ]]; then
  LOG=$(git log "$LAST_TAG"..HEAD --pretty=format:"- %s" --no-merges)
else
  LOG=$(git log --pretty=format:"- %s" --no-merges)
fi

# Prepend new entry to CHANGELOG.md
CHANGELOG_ENTRY="## v$NEW_VERSION — $TODAY

$LOG"

if [[ -f CHANGELOG.md ]]; then
  EXISTING=$(cat CHANGELOG.md)
  printf '%s\n\n%s\n' "$CHANGELOG_ENTRY" "$EXISTING" > CHANGELOG.md
else
  printf '# Changelog\n\n%s\n' "$CHANGELOG_ENTRY" > CHANGELOG.md
fi

echo "→ Changelog updated"

# Commit the version bump (tag after the build so a failed build leaves no tag)
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml CHANGELOG.md
git commit -m "chore: release v$NEW_VERSION"

# The gateway ships as a Tauri sidecar (bundle.externalBin). It is built by a
# separate script, so `tauri build` alone would silently package whatever stale
# binary is sitting in src-tauri/binaries/. Always rebuild it first.
echo "→ Building gateway sidecar..."
./gateway/build-sidecar.sh

echo "→ Building (signing + notarization can take a few minutes)..."

npm run tauri build

APP_PATH="src-tauri/target/release/bundle/macos/Compass.app"
DMG_PATH="src-tauri/target/release/bundle/dmg/Compass_${NEW_VERSION}_aarch64.dmg"

# Verify the artifacts are signed AND notarized before committing anything.
# An artifact that fails any of these checks is rejected by Gatekeeper on
# other machines and must never be shipped.
echo "→ Verifying signature and notarization..."
codesign --verify --deep --strict "$APP_PATH"
xcrun stapler validate "$APP_PATH"
if ! spctl -a -t exec -vv "$APP_PATH" 2>&1 | grep -q "Notarized Developer ID"; then
  echo "✗ Gatekeeper does not accept the app as notarized — not committing artifacts."
  echo "  Check the notarization log: xcrun notarytool history --apple-id \$APPLE_ID --team-id \$APPLE_TEAM_ID"
  exit 1
fi
codesign --verify "$DMG_PATH"
echo "✓ App is signed and notarized"

# A valid signature says nothing about whether the thing runs. v0.2.0 shipped
# signed, notarized and Gatekeeper-clean, yet the sidecar died on launch (the
# hardened runtime denied V8 its CodeRange) and the app was dead on arrival.
# Boot the bundled gateway and make it answer before anything gets committed.
echo "→ Smoke-testing the bundled gateway..."
if lsof -nP -tiTCP:4000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "✗ Something is already listening on :4000 — stop it so the smoke test is meaningful."
  exit 1
fi

SMOKE_LOG=$(mktemp)
"$APP_PATH/Contents/MacOS/compass-gateway" >"$SMOKE_LOG" 2>&1 &
SMOKE_PID=$!
trap 'kill $SMOKE_PID 2>/dev/null || true' EXIT

SMOKE_OK=""
for _ in $(seq 1 40); do
  if curl -sf http://localhost:4000/health >/dev/null 2>&1; then SMOKE_OK=1; break; fi
  kill -0 $SMOKE_PID 2>/dev/null || break   # process died; stop waiting
  sleep 0.5
done

kill $SMOKE_PID 2>/dev/null || true
trap - EXIT

if [[ -z "$SMOKE_OK" ]]; then
  echo "✗ Bundled gateway never answered on http://localhost:4000/health — not committing artifacts."
  echo "  Gateway output:"
  sed 's/^/    /' "$SMOKE_LOG"
  rm -f "$SMOKE_LOG"
  exit 1
fi
rm -f "$SMOKE_LOG"
echo "✓ Bundled gateway boots and serves /health"

# Copy DMG to releases/ and commit
RELEASE_DIR="releases/v$NEW_VERSION"
mkdir -p "$RELEASE_DIR"
cp "$DMG_PATH" "$RELEASE_DIR/"
cp -r "$APP_PATH" "$RELEASE_DIR/" 2>/dev/null || true

git add "$RELEASE_DIR/Compass_${NEW_VERSION}_aarch64.dmg"
git commit -m "release: add Compass_${NEW_VERSION}_aarch64.dmg"
git tag "v$NEW_VERSION"

echo ""
echo "✓ v$NEW_VERSION released"
echo "  Artifacts: $RELEASE_DIR"
echo "  Run 'git push && git push --tags' to publish"
