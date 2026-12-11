import CreateResponseDTO from '../CreateResponseDTO';

export default class CreateWebsiteResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateWebsiteResponseDTO;
  clone(): CreateWebsiteResponseDTO;
}
