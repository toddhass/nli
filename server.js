import http from 'node:http';
import { readFile } from 'node:fs/promises'; 

const { SUPABASE_URL, SUPABASE_ANON_KEY, PORT = 3000 } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_ANON_KEY in .env');
  process.exit(1);
}
const files = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/supabase.js': ['node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'text/javascript'],
};

http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/config.js') {
    res.writeHead(200, { 'content-type': 'text/javascript' });
    return res.end(`window.CONFIG=${JSON.stringify({ url: SUPABASE_URL, key: SUPABASE_ANON_KEY })}`);
  }
  const file = files[path];
  if (!file) return res.writeHead(404).end('Not found');
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    res.writeHead(200, { 'content-type': file[1] }).end(body);
  } catch {
    res.writeHead(500).end('Missing file. Run npm install.');
  }
}).listen(PORT, '0.0.0.0', () => console.log(`PO tracker on port ${PORT}`));
