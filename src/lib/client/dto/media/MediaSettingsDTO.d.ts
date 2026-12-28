import DTO from '../DTO';
import MediaFilterDTO from './MediaFilterDTO';
export default class MediaSettingsDTO extends DTO {
  get websiteId(): string;
  get mediaFilter(): MediaFilterDTO | null;
  set mediaFilter(value: MediaFilterDTO | { type: 'allow' | 'block', mimeTypes: string[] } | null);

  constructor(
    websiteId: string,
    mediaFilter: MediaFilterDTO | { type: 'allow' | 'block', mimeTypes: string[] } | null
  );

  static fromJSON(json: any): MediaSettingsDTO;
  clone(): MediaSettingsDTO;
  toJSON(): {
    websiteId: string
    mediaFilter: {
      type: 'allow' | 'block'
      mimeTypes: string[]
    } | null
  };
}
