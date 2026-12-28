import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const distMain = path.resolve('dist/main.js');
const tmpBundle = path.resolve('dist/main.bundle.mjs');

await esbuild.build({
  entryPoints: [distMain],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: tmpBundle,
  minify: true,
  external: [
    '@node-rs/argon2',
    '@nestjs/swagger',
    '@nestjs/microservices',
    '@nestjs/websockets',
    'class-transformer/storage',
    'pg-native',
  ],
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

fs.renameSync(tmpBundle, distMain);
