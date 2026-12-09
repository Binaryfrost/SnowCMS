import DTO from '../../../DTO.js';
import CollectionEntryInputDTO from '../CollectionEntryInputDTO.js';

export default class CollectionEntryDraftWithDataDTO extends DTO {
  #id;
  #entryId;
  #collectionId;
  #createdAt;
  #updatedAt;
  #data;

  /**
   * @param {string} id
   * @param {string | null} entryId
   * @param {string} collectionId
   * @param {number} createdAt
   * @param {number} updatedAt
   * @param {CollectionEntryInputDTO[]} data
   */
  constructor(id, entryId, collectionId, createdAt, updatedAt, data) {
    super();
    this.#id = this.validator(id, 'id').required().string().getValue();
    this.#entryId = this.validator(entryId, 'entryId').string().getValue();
    this.#collectionId = this.validator(collectionId, 'collectionId').required().string().getValue();
    this.#createdAt = this.validator(createdAt, 'createdAt').required().number().getValue();
    this.#updatedAt = this.validator(updatedAt, 'updatedAt').required().number().getValue();
    this.#data = this.validator(data, 'data').required().array().getValue();
  }

  get id() {
    return this.#id;
  }

  get entryId() {
    return this.#entryId;
  }

  get collectionId() {
    return this.#collectionId;
  }

  get createdAt() {
    return this.#createdAt;
  }

  get updatedAt() {
    return this.#updatedAt;
  }

  get data() {
    return this.#data;
  }

  clone() {
    return new CollectionEntryDraftWithDataDTO(
      this.id,
      this.entryId,
      this.collectionId,
      this.createdAt,
      this.updatedAt,
      this.data.map((input) => input.clone())
    );
  }

  static fromJSON(json) {
    return new CollectionEntryDraftWithDataDTO(
      json.id,
      json.entryId,
      json.collectionId,
      json.createdAt,
      json.updatedAt,
      json.data.map((input) => CollectionEntryInputDTO.fromJSON(input))
    );
  }

  toJSON() {
    return {
      id: this.id,
      entryId: this.entryId,
      collectionId: this.collectionId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      data: this.data.map((input) => input.toJSON())
    };
  }
}
