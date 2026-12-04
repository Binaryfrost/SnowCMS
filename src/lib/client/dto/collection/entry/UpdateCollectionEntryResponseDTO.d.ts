import SuccessResponseDTO from '../../SuccessResponseDTO';

export default class UpdateCollectionEntryResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateCollectionEntryResponseDTO;
  clone(): UpdateCollectionEntryResponseDTO;
}
