import SuccessResponseDTO from './SuccessResponseDTO.js';

/**
 * Base response DTO for delete operations (message only). Subclasses exist per
 * resource so clients can type each endpoint individually.
 */
export default class DeleteResponseDTO extends SuccessResponseDTO {}
