import SuccessResponseDTO from '../SuccessResponseDTO';

export default class UpdateWebsiteResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateWebsiteResponseDTO;
  clone(): UpdateWebsiteResponseDTO;
}
