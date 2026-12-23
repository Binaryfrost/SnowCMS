import crypto from 'crypto';
import type { RequestHandler } from 'express';

// TODO: Remove after upgrade to Express v5
export function asyncRouteFix<T extends RequestHandler>(callback: T): RequestHandler {
  return (req, res, next) => {
    new Promise((resolve) => {
      resolve(callback(req, res, next));
    }).catch(next);
  };
}

export function secureRandom(bytes: number = 32, encoding: BufferEncoding = 'base64url') {
  return crypto.randomBytes(bytes).toString(encoding);
}
