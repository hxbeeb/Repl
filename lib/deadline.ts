/**
 * Vercel's Hobby plan kills a request after 300 seconds, without an answer. Long work
 * stops itself a little earlier so people get an explanation and sandboxes get removed.
 */
const BUDGET_MS = 280_000;

export class OutOfTimeError extends Error {}

export class Deadline {
  private readonly end = Date.now() + BUDGET_MS;
  constructor(private readonly message: string) {}

  /** Milliseconds left, at most `limit`. Throws once the time is used up. */
  remaining(limit = Infinity): number {
    const left = this.end - Date.now();
    if (left <= 0) throw this.error();
    return Math.min(left, limit);
  }

  get passed(): boolean {
    return Date.now() >= this.end;
  }

  error(): OutOfTimeError {
    return new OutOfTimeError(this.message);
  }
}
