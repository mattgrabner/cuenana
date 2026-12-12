import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'cuenana' }));

const dist = path.resolve(__dirname, '../dist');
app.use(express.static(dist));
app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

const port = process.env.PORT || 8787;
app.listen(port, () => console.log(`Cuenana server listening on http://localhost:${port}`));
