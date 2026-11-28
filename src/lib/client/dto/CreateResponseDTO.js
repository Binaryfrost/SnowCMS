import SuccessResponseDTO from './SuccessResponseDTO.js';

/**
 * Base response DTO for create-like operations. Like {@link SuccessResponseDTO}
 * but the ID is required.
 */
export default class CreateResponseDTO extends SuccessResponseDTO {
  /**
   * @param {string} message
   * @param {string} id
   */
  constructor(message, id) {
    super(message, id);
    // Create-like responses always return an ID
    this.validator(id, 'id').required().string().getValue();
  }
}
