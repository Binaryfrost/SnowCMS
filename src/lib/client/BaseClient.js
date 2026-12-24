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
  #url;
  #apiKey;

  constructor(url, apiKey) {
    this.#url = url.replace(/\/+$/, '');
    this.#apiKey = apiKey;
  }

  /**
   * Makes a request to any route under the CMS API root.
   * @param {string} method
   * @param {string} path
   * @param {{ query?: Record<string, unknown>, body?: unknown }} [opts]
   * @returns {Promise<unknown>}
   */
  async request(method, path, opts = {}) {
    const reqUrl = `${this.#url}${appendQuery(path, opts.query)}`;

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
      body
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
