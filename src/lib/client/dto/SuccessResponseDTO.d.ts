export class SuccessResponseDTOBuilder {
  withMessage(message: string): this;
  withId(id: string): this;
  build(): SuccessResponseDTO;
}

export default class SuccessResponseDTO {
  get message(): string;
  get id(): string | null;

  constructor(message: string, id?: string | null);

  static fromJSON(json: any): SuccessResponseDTO;
  clone(): SuccessResponseDTO;
  toJSON(): {
    message: string
    id?: string
  };
}
