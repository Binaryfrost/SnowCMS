import DTO from './DTO';

export default class PaginatedDTO extends DTO {
  readonly _metadata: {
    page: number
    pages: number
  };

  constructor(page: number, pages: number);
}
