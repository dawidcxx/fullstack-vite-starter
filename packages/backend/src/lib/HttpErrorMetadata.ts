import type { HttpStatusCodes } from "@the_application_name/common";

type HttpErrorMetadata = {
  status: (typeof HttpStatusCodes)[keyof typeof HttpStatusCodes];
};

const httpErrorMetadata = new WeakMap<object, HttpErrorMetadata>();

export function HttpError(meta: HttpErrorMetadata) {
  return function <T extends new (...args: never[]) => Error>(value: T) {
    httpErrorMetadata.set(value, meta);
  };
}

export function getHttpErrorMetadata(error: Error) {
  return httpErrorMetadata.get(error.constructor);
}