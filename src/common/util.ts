import type MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import { BLOCKED_MIME_TYPES } from './blocked-mime-types';

export function random(length: number, charset: string) {
  let output = '';

  for (let i = 0; i < length; i++) {
    output += charset[Math.floor(Math.random() * charset.length)];
  }

  return output;
}

export function randomHex(length: number) {
  return random(length, '0123456789abcdef');
}

export function mimeTypeMatch(imageMime: string, filterMime: string) {
  if (filterMime.endsWith('/*')) {
    const wildcardType = filterMime.replace('/*', '');
    return imageMime.startsWith(wildcardType);
  }

  return filterMime === imageMime;
}

export type MediaFilterLike = ReturnType<MediaFilterDTO['toJSON']>;

export function isMimeTypeBlocked(mimeType: string) {
  return BLOCKED_MIME_TYPES.some((blocked) => mimeTypeMatch(mimeType, blocked));
}

export function isMimeTypeAllowedByMediaFilter(
  mimeType: string,
  filter?: MediaFilterLike | null
) {
  if (isMimeTypeBlocked(mimeType)) {
    return false;
  }

  if (!filter || filter.mimeTypes.length === 0) {
    return true;
  }

  const matches = filter.mimeTypes.some((type) => mimeTypeMatch(mimeType, type));
  return filter.type === 'allow' ? matches : !matches;
}
