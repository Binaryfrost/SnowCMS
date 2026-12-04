import DeleteResponseDTO from '../DeleteResponseDTO';

export default class DeleteWebsiteResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteWebsiteResponseDTO;
  clone(): DeleteWebsiteResponseDTO;
}
