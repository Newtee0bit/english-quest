import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_DIR = path.resolve(__dirname, 'data', 'knowledge');

function listKnowledgeFiles(): string[] {
  if (!fs.existsSync(KNOWLEDGE_DIR)) return [];
  return fs
    .readdirSync(KNOWLEDGE_DIR)
    .filter((f) => /^[a-zA-Z0-9._-]+\.json$/.test(f))
    .sort();
}

function localKnowledgePacksPlugin(): Plugin {
  const serveKnowledge = (
    reqUrl: string | undefined,
    res: {
      statusCode: number;
      setHeader: (name: string, value: string) => void;
      end: (chunk?: string) => void;
    },
    next: () => void,
  ) => {
    if (!reqUrl || !reqUrl.startsWith('/knowledge/')) {
      next();
      return;
    }

    const cleanPath = reqUrl.split('?')[0].replace(/^\/knowledge\//, '');
    if (cleanPath === 'manifest.json') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ files: listKnowledgeFiles() }));
      return;
    }

    if (!/^[a-zA-Z0-9._-]+\.json$/.test(cleanPath)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Invalid knowledge pack filename.' }));
      return;
    }

    const target = path.resolve(KNOWLEDGE_DIR, cleanPath);
    if (!target.startsWith(KNOWLEDGE_DIR + path.sep) || !fs.existsSync(target)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Knowledge pack not found.' }));
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(fs.readFileSync(target, 'utf-8'));
  };

  return {
    name: 'local-knowledge-packs',
    configureServer(server) {
      server.middlewares.use((req, res, next) => serveKnowledge(req.url, res, next));
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => serveKnowledge(req.url, res, next));
    },
    generateBundle() {
      const files = listKnowledgeFiles();
      this.emitFile({
        type: 'asset',
        fileName: 'knowledge/manifest.json',
        source: JSON.stringify({ files }, null, 2),
      });
      for (const file of files) {
        const content = fs.readFileSync(path.join(KNOWLEDGE_DIR, file), 'utf-8');
        this.emitFile({
          type: 'asset',
          fileName: `knowledge/${file}`,
          source: content,
        });
      }
    },
  };
}

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [react(), tailwindcss(), localKnowledgePacksPlugin()],
  server: {
    port: 5173,
    open: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    css: false,
  },
});