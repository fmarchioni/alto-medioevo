# Pubblica il multiplayer su Cloudflare, in un Worker a parte (alto-medioevo-insieme): il sito del gioco non si tocca.
# Alla fine stampa l'indirizzo e la parola d'ordine (la stessa della prova del duello). Il segreto resta fuori da git.
Set-Location (Join-Path $PSScriptRoot '..\..')
$c = 'src/multiplayer/wrangler.jsonc'
npx wrangler whoami
if ($LASTEXITCODE -ne 0) { npx wrangler login; if ($LASTEXITCODE -ne 0) { exit 1 } }
npx tsc --noEmit
if ($LASTEXITCODE -ne 0) { exit 1 }
npx vite build --config src/multiplayer/vite.config.ts
if ($LASTEXITCODE -ne 0) { exit 1 }
npx vite build --config src/multiplayer/vite.config.ts --mode stanza
if ($LASTEXITCODE -ne 0) { exit 1 }
npx wrangler deploy --config $c --secrets-file tools/duello/.dev.vars
if ($LASTEXITCODE -ne 0) { exit 1 }
Write-Host "`nParola d'ordine: $((Get-Content tools/duello/.dev.vars) -replace '^PAROLA=', '')"
Write-Host 'Per togliere tutto (anche le partite): npx wrangler delete --config src/multiplayer/wrangler.jsonc'
