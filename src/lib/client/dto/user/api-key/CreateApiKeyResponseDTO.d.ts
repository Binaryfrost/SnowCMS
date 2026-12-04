import ApiKeySecretDTO from './ApiKeySecretDTO';

export default class CreateApiKeyResponseDTO extends ApiKeySecretDTO {
  static fromJSON(json: any): CreateApiKeyResponseDTO;
  clone(): CreateApiKeyResponseDTO;
}
