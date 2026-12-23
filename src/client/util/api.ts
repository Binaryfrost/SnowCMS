import Cookies from 'js-cookie';
import type DTO from '@binaryfrost/snowcms-client/dto/DTO';
import { CSRF_COOKIE, CSRF_HEADER, CSRF_METHODS } from '../../common/constants';

interface RequestBase {
  route: string
}

interface RequestWithoutData extends RequestBase {
  method: 'GET' | 'DELETE'
}

interface RequestWithData extends RequestBase {
  method: 'POST' | 'PUT' | 'PATCH',
  data?: FormData | object
}

type Request = RequestWithData | RequestWithoutData

export interface HttpResponse<T = any> {
  status: number
  body: T & { error?: string }
}

async function request<T>(opts: Request): Promise<HttpResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };

  if (CSRF_METHODS.includes(opts.method)) {
    const csrfToken = Cookies.get(CSRF_COOKIE);
    headers[CSRF_HEADER] = csrfToken;
  }

  let serializedData: string;

  // METHODS_THAT_CAN_CONTAIN_DATA.includes(request.method) would be better, but TypeScript wouldn't allow it
  if (opts.method === 'POST' || opts.method === 'PUT' || opts.method === 'PATCH') {
    if (!opts.data) {
      serializedData = undefined;
    } else if (opts.data instanceof FormData) {
      serializedData = JSON.stringify(Object.fromEntries(opts.data));
    } else {
      serializedData = JSON.stringify(opts.data);
    }
  }

  const resp = await fetch(opts.route, {
    method: opts.method,
    headers,
    body: serializedData
  });

  if (resp.status === 401 && !location.pathname.startsWith('/login')) {
    localStorage.setItem('redirect', location.pathname);
    location.href = '/login';
  }

  const respData = await resp.text();
  return {
    status: resp.status,
    body: respData ? JSON.parse(respData) : {}
  };
}

export async function get<T = any>(route: string) {
  return request<T>({
    method: 'GET',
    route
  });
}

export async function post<T = any>(route: string, data: FormData | object) {
  return request<T>({
    method: 'POST',
    route,
    data
  });
}

export async function patch<T = any>(route: string, data: FormData | object) {
  return request<T>({
    method: 'PATCH',
    route,
    data
  });
}

export async function put<T = any>(route: string, data: FormData | object) {
  return request<T>({
    method: 'PUT',
    route,
    data
  });
}

export async function del<T = any>(route: string) {
  return request<T>({
    method: 'DELETE',
    route
  });
}

export interface DTOClass<T extends DTO = DTO> {
  fromJSON(json: any): T
}

function errorResponse<T = any>(error: any): HttpResponse<T> {
  return {
    status: typeof error?.status === 'number' ? error.status : 400,
    body: {
      error: error?.message || 'An error occurred'
    } as T & { error?: string }
  };
}

/**
 * Requests that build a request DTO and parse the response into a response DTO.
 * Validation errors from request/response DTO construction are converted into a
 * 400 response so callers can handle them uniformly.
 * @param method
 * @param route
 * @param ResponseDTO
 * @param makeBody
 */
async function requestDTO<T extends DTO>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  route: string,
  ResponseDTO: DTOClass<T>,
  makeBody?: () => DTO
): Promise<HttpResponse<T>> {
  try {
    const data = makeBody ? makeBody().toJSON() : undefined;
    let resp: HttpResponse<any>;

    if (method === 'GET') {
      resp = await get(route);
    } else if (method === 'DELETE') {
      resp = await del(route);
    } else {
      resp = await request<any>({ method, route, data });
    }

    if (resp.status >= 200 && resp.status < 300) {
      return {
        status: resp.status,
        body: (ResponseDTO.fromJSON(resp.body) as T & { error?: string }).toJSON()
      };
    }

    return resp;
  } catch (e) {
    return errorResponse<T>(e);
  }
}

export function getDTO<T extends DTO>(route: string, ResponseDTO: DTOClass<T>) {
  return requestDTO('GET', route, ResponseDTO);
}

export function postDTO<T extends DTO>(
  route: string,
  ResponseDTO: DTOClass<T>,
  makeBody?: () => DTO
) {
  return requestDTO('POST', route, ResponseDTO, makeBody);
}

export function putDTO<T extends DTO>(
  route: string,
  ResponseDTO: DTOClass<T>,
  makeBody?: () => DTO
) {
  return requestDTO('PUT', route, ResponseDTO, makeBody);
}

export function patchDTO<T extends DTO>(
  route: string,
  ResponseDTO: DTOClass<T>,
  makeBody?: () => DTO
) {
  return requestDTO('PATCH', route, ResponseDTO, makeBody);
}

export function deleteDTO<T extends DTO>(route: string, ResponseDTO: DTOClass<T>) {
  return requestDTO('DELETE', route, ResponseDTO);
}

export const S3_UPLOAD_ERRORS = Object.freeze({
  TIMED_OUT: 'Timed out',
  ERROR: 'An error occurred',
  ABORTED: 'Upload aborted'
});

interface S3UploadResponse {
  status: number
}

export async function s3Upload(
  url: string, type: string, data: File | Blob,
  progressCallback: (percent: number) => void
) {
  return new Promise<S3UploadResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        progressCallback(e.loaded / e.total);
      }
    });
    xhr.addEventListener('loadend', () => resolve({ status: xhr.status }));
    xhr.upload.addEventListener('timeout', () => reject(S3_UPLOAD_ERRORS.TIMED_OUT));
    xhr.upload.addEventListener('error', () => reject(S3_UPLOAD_ERRORS.ERROR));
    xhr.upload.addEventListener('abort', () => reject(S3_UPLOAD_ERRORS.ABORTED));

    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', type);
    xhr.send(data);
  });
}
