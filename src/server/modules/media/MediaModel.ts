import Model from '../Model';

export default class MediaModel extends Model {
  private id: string;
  private websiteId: string;
  private origFileName: string;
  private fileName: string;
  private fileSize: number;
  private fileType: string;
  private thumbName: string | null;
  private timestamp: number;

  constructor(
    id: string,
    websiteId: string,
    origFileName: string,
    fileName: string,
    fileSize: number,
    fileType: string,
    timestamp: number,
    thumbName?: string
  ) {
    super();
    this.id = id;
    this.websiteId = websiteId;
    this.origFileName = origFileName;
    this.fileName = fileName;
    this.fileSize = fileSize;
    this.fileType = fileType;
    this.timestamp = timestamp;
    this.thumbName = thumbName || null;
  }

  getId(): string {
    return this.id;
  }

  getWebsiteId(): string {
    return this.websiteId;
  }

  getOrigFileName(): string {
    return this.origFileName;
  }

  getFileName(): string {
    return this.fileName;
  }

  setFileName(name: string): void {
    this.fileName = name;
  }

  getFileSize(): number {
    return this.fileSize;
  }

  getFileType(): string {
    return this.fileType;
  }

  getThumbName(): string | null {
    return this.thumbName;
  }

  getTimestamp(): number {
    return this.timestamp;
  }
}
