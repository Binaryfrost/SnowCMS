import ApiKeySecretDTO from './ApiKeySecretDTO';

export default class ResetApiKeyResponseDTO extends ApiKeySecretDTO {
  static fromJSON(json: any): ResetApiKeyResponseDTO;
  clone(): ResetApiKeyResponseDTO;
}
