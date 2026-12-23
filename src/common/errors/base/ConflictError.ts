import ExpressError from './ExpressError';

export default class ConflictError extends ExpressError {
  constructor(message?: string) {
    super(message || 'Conflict', 409);
  }
}
