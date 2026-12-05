// Portfolio Project #3 - Study Habits Research Survey
// The server uses only Node.js built-in modules; no package installation is needed.
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'responses.json');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ADMIN_KEY = process.env.ADMIN_KEY || crypto.randomBytes(18).toString('base64url');
const MAX_BODY_BYTES = 8 * 1024;
const MAX_RESPONSES = 100_000;

const ALLOWED_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);

function send(res, status, body, contentType = 'application/json; charset=utf-8', extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function sendJson(res, status, value) {
  send(res, status, JSON.stringify(value), 'application/json; charset=utf-8');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('The submitted form is too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function isValidSubmission(value) {
  const studyTime = ['0-2 hours', '3-5 hours', '6-10 hours', '11 or more hours'];
  const methods = ['Reading notes', 'Practice questions', 'Videos or lessons', 'Group study', 'Other'];
  const breaks = ['About every 25 minutes', 'About every 50 minutes', 'Only when I feel tired', 'I rarely take breaks'];
  const environments = ['A quiet room', 'A library or shared study space', 'At home with some background noise', 'It varies'];
  const planning = ['Daily list', 'Weekly plan', 'Calendar or app', 'I do not usually plan'];

  return value && typeof value === 'object'
    && studyTime.includes(value.studyTime)
    && methods.includes(value.method)
    && breaks.includes(value.breaks)
    && environments.includes(value.environment)
    && planning.includes(value.planning)
    && Number.isInteger(value.focus) && value.focus >= 1 && value.focus <= 5
    && value.consent === true;
}

async function loadResponses() {
  try {
    const contents = await fs.promises.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(contents);
    if (!Array.isArray(parsed)) throw new Error('The saved data is not a list.');
    return parsed;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function saveResponses(responses) {
  await fs.promises.mkdir(DATA_DIR, { recursive: true });
  const temporary = `${DATA_FILE}.tmp`;
  await fs.promises.writeFile(temporary, `${JSON.stringify(responses, null, 2)}\n`, 'utf8');
  await fs.promises.rename(temporary, DATA_FILE);
}

function authorised(req) {
  const provided = req.headers.authorization || '';
  const match = /^Bearer ([A-Za-z0-9_-]+)$/.exec(provided);
  if (!match) return false;
  const expected = Buffer.from(ADMIN_KEY);
  const actual = Buffer.from(match[1]);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function csvCell(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && ALLOWED_FILES.has(url.pathname)) {
    const [file, type] = ALLOWED_FILES.get(url.pathname);
    try {
      const contents = await fs.promises.readFile(path.join(PUBLIC_DIR, file));
      send(res, 200, contents, type);
    } catch {
      sendJson(res, 500, { error: 'The website file could not be loaded.' });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/responses') {
    let submission;
    try {
      submission = JSON.parse(await readBody(req));
    } catch (error) {
      sendJson(res, error.statusCode || 400, { error: error.statusCode ? error.message : 'Please send a valid form response.' });
      return;
    }
    if (!isValidSubmission(submission)) {
      sendJson(res, 400, { error: 'Please complete each question and confirm the anonymous survey notice.' });
      return;
    }
    try {
      const responses = await loadResponses();
      if (responses.length >= MAX_RESPONSES) {
        sendJson(res, 507, { error: 'This project has reached its demo storage limit.' });
        return;
      }
      // Store anonymous answers and a timestamp. Do not save names, email addresses, IPs or browser details.
      responses.push({
        submittedAt: new Date().toISOString(),
        studyTime: submission.studyTime,
        method: submission.method,
        planning: submission.planning,
        breaks: submission.breaks,
        environment: submission.environment,
        focus: submission.focus,
      });
      await saveResponses(responses);
      sendJson(res, 201, { message: 'Thank you. Your anonymous answer has been recorded.' });
    } catch {
      sendJson(res, 500, { error: 'The answer could not be saved. Please try again.' });
    }
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/admin/')) {
    if (!authorised(req)) {
      sendJson(res, 401, { error: 'Enter the project administrator key to view responses.' });
      return;
    }
    try {
      const responses = await loadResponses();
      if (url.pathname === '/api/admin/responses') {
        sendJson(res, 200, { responses });
        return;
      }
      if (url.pathname === '/api/admin/export.csv') {
        const columns = ['submittedAt', 'studyTime', 'method', 'planning', 'breaks', 'environment', 'focus'];
        const rows = [columns, ...responses.map((row) => columns.map((key) => row[key] ?? ''))];
        const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
        send(res, 200, csv, 'text/csv; charset=utf-8', {
          'Content-Disposition': 'attachment; filename="study-habits-responses.csv"',
        });
        return;
      }
      sendJson(res, 404, { error: 'Admin endpoint not found.' });
    } catch {
      sendJson(res, 500, { error: 'Saved responses could not be read.' });
    }
    return;
  }

  sendJson(res, 404, { error: 'Page not found.' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) sendJson(res, 500, { error: 'The request could not be completed.' });
    else res.destroy();
  });
});

server.listen(PORT, HOST, () => {
  console.log('Study Habits Research Survey is ready.');
  console.log(`Open http://${HOST}:${PORT} in your browser.`);
  console.log(`Administrator key: ${ADMIN_KEY}`);
  console.log('Keep this key private. Do not share it with survey participants.');
  console.log(`Saved responses: ${DATA_FILE}`);
});

server.on('error', (error) => {
  console.error(`Could not start the server: ${error.message}`);
  process.exitCode = 1;
});
