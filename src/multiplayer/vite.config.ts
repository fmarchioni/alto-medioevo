import path from 'node:path';
import { defineConfig } from 'vite';

// Il multiplayer: la pagina (dist-insieme, con tutto public/) e la stanza (dist-insieme-server), costruite dallo stesso codice del gioco.
//   npx vite build --config src/multiplayer/vite.config.ts               la pagina
//   npx vite build --config src/multiplayer/vite.config.ts --mode stanza  il Worker
const qui = import.meta.dirname, radice = path.resolve(qui, '../..');
export default defineConfig(({ mode }) => (mode === 'stanza' ? {
  root: qui,
  publicDir: false,
  ssr: { noExternal: true, target: 'webworker' },
  build: { ssr: path.join(qui, 'stanza.ts'), outDir: path.join(radice, 'dist-insieme-server'), emptyOutDir: true, target: 'es2022', rollupOptions: { output: { entryFileNames: 'stanza.js' } } },
} : {
  root: qui,
  publicDir: path.join(radice, 'public'),
  build: { outDir: path.join(radice, 'dist-insieme'), emptyOutDir: true, target: 'es2022' },
}));
