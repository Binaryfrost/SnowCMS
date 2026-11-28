import DeleteResponseDTO from '../../DeleteResponseDTO';

export default class DeleteApiKeyResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteApiKeyResponseDTO;
  clone(): DeleteApiKeyResponseDTO;
}
