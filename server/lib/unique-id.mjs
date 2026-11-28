/**
 * Ids for organization records.
 *
 * Ids are readable (`dept-engineering`) rather than random, which makes the
 * JSON data file easy to inspect and keeps URLs stable. A numeric suffix is
 * added only when the slug is already taken.
 */

import { slugify } from '../repositories/organization.repository.mjs';

/**
 * @param {string} prefix e.g. `dept`
 * @param {string} name human-readable name
 * @param {readonly string[]} existing ids already in use
 */
export function uniqueId(prefix, name, existing) {
  const base = `${prefix}-${slugify(name) || 'item'}`;
  if (!existing.includes(base)) {
    return base;
  }

  let index = 2;
  while (existing.includes(`${base}-${index}`)) {
    index += 1;
  }
  return `${base}-${index}`;
}
