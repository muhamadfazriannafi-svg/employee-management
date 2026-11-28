/**
 * Small HTTP helpers for the BFF (no framework).
 */

export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} code machine-readable, e.g. `not_found`
   * @param {string} message human-readable, safe to show in a toast
   * @param {Record<string, unknown>} [details]
   */
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** @param {import('node:http').ServerResponse} res */
export function sendJson(res, status, body, headers = {}) {
  const payload = Buffer.from(JSON.stringify(body), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(payload);
}

export function sendError(res, error) {
  if (error instanceof HttpError) {
    sendJson(res, error.status, {
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  console.error('[bff] unhandled error:', error);
  sendJson(res, 500, {
    error: { code: 'internal_error', message: 'Terjadi kesalahan pada server.' },
  });
}

/** Reads and parses a JSON request body with a hard size limit. */
export async function readJson(req, limit = 256 * 1024) {
  const type = req.headers['content-type'] ?? '';
  if (!type.includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'Content-Type harus application/json.');
  }

  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      throw new HttpError(413, 'payload_too_large', 'Request body terlalu besar.');
    }
    chunks.push(chunk);
  }

  if (size === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body bukan JSON yang valid.');
  }
}

/**
 * Like `readJson`, but an empty body is allowed. `DELETE` requests often carry
 * an optional payload (e.g. `{ reassignTo }`) and a request without one is not
 * an error.
 */
export async function readOptionalJson(req) {
  const length = Number(req.headers['content-length'] ?? 0);
  if (length === 0 && !req.headers['transfer-encoding']) {
    return {};
  }
  return readJson(req);
}

/** @returns {Record<string, string>} */
export function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) {
    return {};
  }

  const cookies = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) {
      continue;
    }
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) {
      cookies[name] = decodeURIComponent(value);
    }
  }
  return cookies;
}

/** @param {Record<string, string|number|boolean>} options `maxAge` in seconds. */
export function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];

  if (typeof options.maxAge === 'number') {
    parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  }
  if (options.secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}
