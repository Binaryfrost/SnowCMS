import Model from '../../../Model';

export default class CollectionEntryDraftModel extends Model {
  private id: string;
  private entryId: string | null;
  private collectionId: string;
  private createdAt: number;
  private updatedAt: number;
  private data: Record<string, string>;

  constructor(
    id: string,
    entryId: string | null,
    collectionId: string,
    createdAt: number,
    updatedAt: number,
    data: Record<string, string>
  ) {
    super();
    this.id = id;
    this.entryId = entryId;
    this.collectionId = collectionId;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.data = data;
  }

  getId(): string {
    return this.id;
  }

  getEntryId(): string | null {
    return this.entryId;
  }

  setEntryId(entryId: string | null): void {
    this.entryId = entryId;
  }

  getCollectionId(): string {
    return this.collectionId;
  }

  getCreatedAt(): number {
    return this.createdAt;
  }

  getUpdatedAt(): number {
    return this.updatedAt;
  }

  setUpdatedAt(updatedAt: number): void {
    this.updatedAt = updatedAt;
  }

  getData(): Record<string, string> {
    return this.data;
  }

  setData(data: Record<string, string>): void {
    this.data = data;
  }
}

export class CollectionEntryDraftSummaryModel extends Model {
  private id: string;
  private entryId: string | null;
  private collectionId: string;
  private createdAt: number;
  private updatedAt: number;
  private title: string | null;

  constructor(
    id: string,
    entryId: string | null,
    collectionId: string,
    createdAt: number,
    updatedAt: number,
    title: string | null
  ) {
    super();
    this.id = id;
    this.entryId = entryId;
    this.collectionId = collectionId;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.title = title;
  }

  getId(): string {
    return this.id;
  }

  getEntryId(): string | null {
    return this.entryId;
  }

  getCollectionId(): string {
    return this.collectionId;
  }

  getCreatedAt(): number {
    return this.createdAt;
  }

  getUpdatedAt(): number {
    return this.updatedAt;
  }

  getTitle(): string | null {
    return this.title;
  }
}
