import { describe, it, expect } from 'vitest';
import { GameError } from '../errors';

describe('GameError', () => {
  it('is an Error subclass carrying a name and message', () => {
    const error = new GameError('something broke');
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(GameError);
    expect(error.name).toBe('GameError');
    expect(error.message).toBe('something broke');
  });
});
