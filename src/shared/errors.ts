// The subject forbids `this` in client/shared code, with ONE exception: defining custom
// subclasses of Error. This file is that exception (and the ESLint config whitelists it).

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
    // Restore the prototype chain for instanceof to work when targeting ES5-ish output.
    Object.setPrototypeOf(this, GameError.prototype);
  }
}
