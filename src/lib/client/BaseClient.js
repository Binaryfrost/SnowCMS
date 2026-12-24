function appendQuery(path, query) {
  if (!query) return path;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null || item === '') continue;
        params.append(key, String(item));
      }
    } else {
      params.append(key, String(value));
    }
  }

  const qs = params.toString();
  if (!qs) return path;

  return `${path}${path.includes('?') ? '&' : '?'}${qs}`;
}

export default class BaseClient {
  #origin;
  #basePath;
  #apiKey;

  constructor(url, apiKey) {
    const parsed = new URL(url);
    this.#origin = parsed.origin;
    this.#basePath = parsed.pathname.replace(/\/+$/, '');
    this.#apiKey = apiKey;
  }

  #resolveUrl(path, query) {
    if (typeof path !== 'string' || !path.startsWith('/api/')) {
      throw new Error('Request path must target the CMS API');
    }

    const requestPath = appendQuery(path, query);
    const resolved = new URL(`${this.#basePath}${requestPath}`, this.#origin);

    if (
      resolved.origin !== this.#origin ||
      !resolved.pathname.startsWith(`${this.#basePath}/api/`)
    ) {
      throw new Error('Request path must stay within the CMS API');
    }

    return resolved.toString();
  }

  /**
   * Makes a request to any route under the CMS API root.
   * @param {string} method
   * @param {string} path
   * @param {{ query?: Record<string, unknown>, body?: unknown }} [opts]
   * @returns {Promise<unknown>}
   */
  async request(method, path, opts = {}) {
    const reqUrl = this.#resolveUrl(path, opts.query);

    const headers = {
      Authorization: `Bearer ${this.#apiKey}`
    };

    let body;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }

    const resp = await fetch(reqUrl, {
      method,
      headers,
      body,
      redirect: 'error'
    });

    const text = await resp.text();
    let parsedBody;
    if (text) {
      try {
        parsedBody = JSON.parse(text);
      } catch {
        parsedBody = text;
      }
    }

    if (!resp.ok) {
      const error = parsedBody && typeof parsedBody === 'object'
        ? (parsedBody.error || parsedBody.message)
        : parsedBody;
      throw new Error(`Failed to fetch data from CMS: ${error || resp.statusText}`);
    }

    return parsedBody;
  }
}
