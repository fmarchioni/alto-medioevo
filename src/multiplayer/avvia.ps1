# Il multiplayer sul PC, come su Cloudflare: http://127.0.0.1:8789 (la parola d'ordine e' quella di tools\duello\.dev.vars)
Set-Location (Join-Path $PSScriptRoot '..\..')
npx vite build --config src/multiplayer/vite.config.ts
if ($LASTEXITCODE -ne 0) { exit 1 }
npx vite build --config src/multiplayer/vite.config.ts --mode stanza
if ($LASTEXITCODE -ne 0) { exit 1 }
npx wrangler dev --config src/multiplayer/wrangler.jsonc --port 8789 --env-file (Resolve-Path tools/duello/.dev.vars)
