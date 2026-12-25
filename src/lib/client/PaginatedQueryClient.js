const DEFAULT_OPTS = {
  page: 1,
  limit: 10,
  sort: 'asc',
  query: {}
};

/** @param {Record<string, unknown>} params */
function stringifyParams(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null || item === '') continue;
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  return search.toString();
}

export class PaginatedQueryClient {
  /** @type {import('./BaseClient').default} */
  #client;
  /** @type {string} */
  #route;
  /** @type {import('./PaginatedQueryClient').PaginatedQueryOpts} */
  #opts;
  /** @type {string} */
  #listKey;
  /** @type {typeof import('./dto/DTO').default} */
  #listDto;
  /** @type {number} */
  #pages;

  /**
   * @param {import('./BaseClient').default} client
   * @param {string} route
   * @param {import('./PaginatedQueryClient').PaginatedQueryOpts} opts
   * @param {string} listKey The property of the paginated response that holds the list
   * @param {typeof import('./dto/DTO').default} listDto DTO used to parse the response
   */
  constructor(client, route, opts, listKey, listDto) {
    if (route.includes('?')) {
      throw new Error('Do not add query parameters to the route for paginated requests. ' +
        'Pass them in the opts instead');
    }

    this.#client = client;
    this.#route = route;
    this.#opts = {
      ...DEFAULT_OPTS,
      ...opts
    };
    this.#listKey = listKey || 'data';
    this.#listDto = listDto;
  }

  async fetch() {
    const { query, ...opts } = this.#opts;

    const params = {
      ...opts,
      ...query
    };

    const queryString = stringifyParams(params);
    const path = queryString ? `${this.#route}?${queryString}` : this.#route;
    const raw = await this.#client.request('GET', path);
    const json = this.#listDto.fromJSON(raw).toJSON();

    this.#opts.page = json._metadata.page;
    this.#pages = json._metadata.pages;

    return json[this.#listKey];
  }

  get currentPage() {
    return this.#opts.page;
  }

  async getPages() {
    if (typeof this.#pages !== 'number') {
      await this.fetch();
    }

    return this.#pages;
  }

  async goToPage(page) {
    this.#opts.page = page;
    return this.fetch();
  }

  async prev() {
    if (this.#opts.page === 1) {
      throw new Error('Negative page numbers are not allowed');
    }

    return this.goToPage(this.#opts.page - 1);
  }

  async next() {
    return this.goToPage(this.#opts.page + 1);
  }
}
