import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createDashboard } from './usage.mjs';

const input = JSON.parse(await readFile(new URL('./data/service-usage.json', import.meta.url), 'utf8'));
const dashboard = createDashboard(input);

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/api/usage') return json(response, 404, { error: 'Endpoint not found.' });
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return json(response, 405, { error: 'Use GET for this endpoint.' });
  }
  try {
    return json(response, 200, dashboard(Object.fromEntries(url.searchParams)));
  } catch (error) {
    if (error instanceof RangeError) return json(response, 400, { error: error.message });
    console.error(error);
    return json(response, 500, { error: 'Usage data could not be loaded.' });
  }
});

server.listen(Number(process.env.USAGE_API_PORT ?? 3001), '127.0.0.1', () => {
  console.log(`Usage API listening on http://127.0.0.1:${server.address().port}`);
});
