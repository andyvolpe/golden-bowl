/** Typed service errors. Transports map them by `instanceof`: NotFound 404, Conflict 409, BadRequest 400. */
export class NotFound extends Error {
  readonly status = 404
  constructor(message: string) {
    super(message)
    this.name = 'NotFound'
  }
}

export class Conflict extends Error {
  readonly status = 409
  constructor(message: string) {
    super(message)
    this.name = 'Conflict'
  }
}

export class BadRequest extends Error {
  readonly status = 400
  constructor(message: string) {
    super(message)
    this.name = 'BadRequest'
  }
}
