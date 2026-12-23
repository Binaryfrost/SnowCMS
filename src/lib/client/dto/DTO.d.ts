export default class DTO {
  validator<T>(value: T, name: string): any;

  static fromJSON(json: any): DTO;
  toJSON(): any;
  clone(): DTO;
}
