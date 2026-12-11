// Vercel build: write a static site into dist/
import { mkdir, copyFile, writeFile } from 'node:fs/promises';

const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = process.env;
if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY in Vercel');
await mkdir('dist', { recursive: true });
await copyFile('public/index.html', 'dist/index.html');
await copyFile('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'dist/supabase.js');
await writeFile('dist/config.js', `window.CONFIG=${JSON.stringify({ url, key })}`);
