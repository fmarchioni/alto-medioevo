import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * "Salva in modo permanente" della finestra Settings (src/ui/impostazioni.ts): col server di sviluppo (npm run dev,
 * avvia-gioco.bat) POST /__impostazioni riscrive src/impostazioni/impostazioni.json, i valori diversi dal codice.
 * Nel gioco pubblicato (build) l'indirizzo non c'è, e il pulsante resta spento.
 */
function impostazioniSuDisco(): Plugin {
  return {
    name: 'impostazioni-su-disco',
    apply: 'serve',
    configureServer(server) {
      const file = path.resolve(server.config.root, 'src/impostazioni/impostazioni.json');
      server.middlewares.use('/__impostazioni', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end('solo POST');
        }
        let body = '';
        req.on('data', c => (body += c));
        req.on('end', () => {
          try {
            const dati = JSON.parse(body) as unknown;
            if (!dati || typeof dati !== 'object' || Array.isArray(dati)) throw new Error('serve un oggetto');
            const ordinati: Record<string, number | boolean> = {};
            for (const k of Object.keys(dati).sort()) {
              const v = (dati as Record<string, unknown>)[k];
              if (!/^[\w-]+\/[\w.-]+$/.test(k)) throw new Error(`chiave non valida: ${k}`);
              if (typeof v !== 'boolean' && !(typeof v === 'number' && Number.isFinite(v))) throw new Error(`valore non valido per ${k}`);
              ordinati[k] = v;
            }
            fs.writeFileSync(file, JSON.stringify(ordinati, null, 2) + '\n');
            res.end('ok');
          } catch (e) {
            res.statusCode = 400;
            res.end(e instanceof Error ? e.message : String(e));
          }
        });
      });
    },
  };
}

/** giorni dopo i quali un file di log si cancella */
const LOG_GIORNI = 3;

/**
 * I log del gioco su disco (src/ui/diagnostica.ts), per studiare i guasti fuori dal browser: col server di sviluppo
 * (npm run dev, avvia-gioco.bat) POST /__log aggiunge le voci di una sessione a logs/<sessione>.jsonl, una voce JSON per riga.
 * All'avvio, e poi ogni ora, si cancellano i file più vecchi di LOG_GIORNI giorni. Nel gioco pubblicato (build) non c'è.
 */
function logSuDisco(): Plugin {
  return {
    name: 'log-su-disco',
    apply: 'serve',
    configureServer(server) {
      const dir = path.resolve(server.config.root, 'logs');
      fs.mkdirSync(dir, { recursive: true });
      const pulisci = () => {
        const limite = Date.now() - LOG_GIORNI * 24 * 3600 * 1000;
        for (const f of fs.readdirSync(dir)) {
          if (!f.endsWith('.jsonl')) continue;
          const file = path.join(dir, f);
          try {
            if (fs.statSync(file).mtimeMs < limite) fs.unlinkSync(file);
          } catch { /* già tolto */ }
        }
      };
      pulisci();
      setInterval(pulisci, 3600 * 1000).unref();
      server.middlewares.use('/__log', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end('solo POST');
        }
        let body = '';
        req.on('data', c => (body += c));
        req.on('end', () => {
          try {
            const { sessione, voci } = JSON.parse(body) as { sessione?: unknown; voci?: unknown };
            if (typeof sessione !== 'string' || !/^[\w-]{1,80}$/.test(sessione)) throw new Error('sessione non valida');
            if (!Array.isArray(voci)) throw new Error('servono le voci');
            if (voci.length) fs.appendFileSync(path.join(dir, `${sessione}.jsonl`), voci.map(v => JSON.stringify(v)).join('\n') + '\n');
            res.end('ok');
          } catch (e) {
            res.statusCode = 400;
            res.end(e instanceof Error ? e.message : String(e));
          }
        });
      });
    },
  };
}

/**
 * La grafica di Age of Empires II: per uso personale, non va su GitHub né nel gioco pubblicato. Sta in aoe-locale/ (fuori da public/,
 * così nessuna build la copia) con le stesse cartelle di prima, e col server di sviluppo si serve agli stessi indirizzi: la scelta
 * "Grafica: Age of Empires II" funziona solo qui (src/battaglia/soldati-originali.ts, aoeDisponibile).
 */
function aoeLocale(): Plugin {
  const CARTELLE = /\/(battaglia\/aoe|sprites\/persone48-aoe|sprites\/edifici-aoe)\/[\w.-]+\.png$/;
  return {
    name: 'aoe-locale',
    apply: 'serve',
    configureServer(server) {
      const radice = path.resolve(server.config.root, 'aoe-locale');
      server.middlewares.use((req, res, next) => {
        const m = CARTELLE.exec((req.url ?? '').split('?')[0]);
        const file = m && path.join(radice, m[0]);
        if (!file || !fs.existsSync(file)) return next();
        res.setHeader('Content-Type', 'image/png');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [impostazioniSuDisco(), logSuDisco(), aoeLocale()],
  // i log che crescono non devono svegliare il server
  server: { watch: { ignored: ['**/logs/**', '**/aoe-locale/**'] } },
});
