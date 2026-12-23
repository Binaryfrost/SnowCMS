import CreateResponseDTO from '../../CreateResponseDTO';

export default class ApiKeySecretDTO extends CreateResponseDTO {
  get key(): string;

  constructor(message: string, id: string, key: string);

  static fromJSON(json: any): ApiKeySecretDTO;
  clone(): ApiKeySecretDTO;
  toJSON(): {
    message: string
    id?: string
    key: string
  };
}
