import SuccessResponseDTO from '../SuccessResponseDTO';

export default class UpdateCollectionResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateCollectionResponseDTO;
  clone(): UpdateCollectionResponseDTO;
}
