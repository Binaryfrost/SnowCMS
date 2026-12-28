import SuccessResponseDTO from '../SuccessResponseDTO';
export default class UpdateMediaSettingsResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateMediaSettingsResponseDTO;
  clone(): UpdateMediaSettingsResponseDTO;
}
