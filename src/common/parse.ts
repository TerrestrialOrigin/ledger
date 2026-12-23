import type { z } from 'zod';
import { accepted, problem, refusal } from './problems.js';
import type { Checked, Problem, ProblemPath } from './problems.js';

/** Validates `input` with `schema`; every issue becomes an `invalidInput` problem with its path. */
export function parseWith<T>(schema: z.ZodType<T>, input: unknown, basePath: ProblemPath = []): Checked<T> {
  const result = schema.safeParse(input);
  if (result.success) {
    return accepted(result.data);
  }
  return refusal(problemsFromZodError(result.error, basePath));
}

export function problemsFromZodError(error: z.ZodError, basePath: ProblemPath = []): readonly Problem[] {
  return error.issues.map((issue) =>
    problem('invalidInput', issue.message, [...basePath, ...issue.path.map(toPathSegment)]),
  );
}

/** Joins two validations so that a refusal lists the problems of both. */
export function parsePair<First, Second>(
  first: Checked<First>,
  second: Checked<Second>,
): Checked<readonly [First, Second]> {
  if (first.ok && second.ok) {
    const pair: readonly [First, Second] = [first.value, second.value];
    return accepted(pair);
  }
  return refusal([...problemsOf(first), ...problemsOf(second)]);
}

/** One line summary of a validation error, for exception messages. */
export function summarizeZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.map(toPathSegment).join('.') || '(root)'}: ${issue.message}`)
    .join('; ');
}

function problemsOf(parsed: Checked<unknown>): readonly Problem[] {
  return parsed.ok ? [] : parsed.problems;
}

function toPathSegment(segment: PropertyKey): string | number {
  return typeof segment === 'symbol' ? segment.toString() : segment;
}
