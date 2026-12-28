#!/usr/bin/env bash
# The 3D tools on a GitHub machine. The system libraries Chromium needs are already there; installing them again went through apt,
# which hung for 4 minutes on some machines (2026-12-29), so that is only tried when the browser does not start.
set -u; cd "$(dirname "$0")"
npm ci --silent && timeout 180 npx playwright install chromium-headless-shell > /dev/null || exit 1
starts() { timeout 40 node -e "import('playwright').then(async ({ chromium }) => { const b = await chromium.launch(); await b.close(); }).catch((e) => { console.log(String(e.message).split('\n')[0]); process.exit(1); })"; }
starts || { sudo timeout 420 npx playwright install-deps chromium > /dev/null; starts; }
