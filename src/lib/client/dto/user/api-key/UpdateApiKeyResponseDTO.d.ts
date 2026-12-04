import SuccessResponseDTO from '../../SuccessResponseDTO';

export default class UpdateApiKeyResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateApiKeyResponseDTO;
  clone(): UpdateApiKeyResponseDTO;
}
