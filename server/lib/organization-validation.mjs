/**
 * Request validation for organization writes.
 *
 * Same idea as the employee validator: the Angular form checks the same rules,
 * but the BFF re-checks them so a request sent straight to the API cannot store
 * a broken record. Uniqueness is the only rule that needs the stored data, so it
 * is checked by the caller and passed in through `taken`.
 */

import { ORGANIZATION_STATUSES, POSITION_LEVELS } from '../data/organization.seed.mjs';

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,15}$/;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,60}$/;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** `null`/`''`/missing become `null`; anything else must be a string. */
function optionalRef(value) {
  const trimmed = text(value);
  return trimmed === '' ? null : trimmed;
}

/**
 * Shared field rules for all three organization entities.
 *
 * @param {unknown} body
 * @param {object} options
 * @param {'department'|'group'|'position'} options.kind
 * @param {Set<string>} [options.takenCodes] codes already used by *other* records
 * @param {Set<string>} [options.departmentIds]
 * @param {Set<string>} [options.employeeUsernames]
 * @param {boolean} [options.departmentRequired]
 * @returns {{ value?: object, errors: Record<string, string> }}
 */
export function validateOrganizationRecord(body, options) {
  const { kind, takenCodes = new Set(), departmentIds = new Set(), employeeUsernames = new Set() } =
    options;
  const input = body && typeof body === 'object' ? body : {};
  /** @type {Record<string, string>} */
  const errors = {};

  const id = optionalRef(input.id);
  const name = text(input.name);
  const code = text(input.code).toUpperCase();
  const description = text(input.description);
  const status = text(input.status) || 'Active';

  if (name.length < 2) {
    errors['name'] = 'Nama wajib diisi, minimal 2 karakter.';
  }

  if (code === '') {
    errors['code'] = 'Kode wajib diisi.';
  } else if (!CODE_PATTERN.test(code)) {
    errors['code'] = 'Kode 2-16 karakter, hanya huruf, angka, titik, minus, underscore.';
  } else if (takenCodes.has(code)) {
    errors['code'] = `Kode "${code}" sudah digunakan.`;
  }

  if (!ORGANIZATION_STATUSES.includes(status)) {
    errors['status'] = `Status harus salah satu dari: ${ORGANIZATION_STATUSES.join(', ')}.`;
  }

  if (id !== null && !ID_PATTERN.test(id)) {
    errors['id'] = 'ID tidak valid.';
  }

  let departmentId = null;
  if (kind !== 'department') {
    departmentId = optionalRef(input.departmentId);
    if (!departmentId) {
      errors['departmentId'] = 'Department wajib dipilih.';
    } else if (!departmentIds.has(departmentId)) {
      errors['departmentId'] = 'Department tidak ditemukan.';
    }
  }

  let managerUsername = null;
  let leaderUsername = null;
  let level = null;

  if (kind === 'department' || kind === 'group') {
    const ref = optionalRef(kind === 'department' ? input.managerUsername : input.leaderUsername);
    if (ref !== null && !employeeUsernames.has(ref)) {
      errors[kind === 'department' ? 'managerUsername' : 'leaderUsername'] =
        'Employee tidak ditemukan.';
    }
    if (kind === 'department') {
      managerUsername = ref;
    } else {
      leaderUsername = ref;
    }
  }

  if (kind === 'position') {
    level = text(input.level);
    if (!POSITION_LEVELS.includes(level)) {
      errors['level'] = `Level harus salah satu dari: ${POSITION_LEVELS.join(', ')}.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  const base = { name, code, description, status };
  if (kind === 'department') {
    return { errors, value: { ...base, managerUsername } };
  }
  if (kind === 'group') {
    return { errors, value: { ...base, departmentId, leaderUsername } };
  }
  return { errors, value: { ...base, departmentId, level } };
}

/**
 * Payload for the "move the children, then delete" flow.
 *
 * @param {unknown} body
 * @returns {{ reassignTo: string|null }}
 */
export function parseReassign(body) {
  const input = body && typeof body === 'object' ? body : {};
  return { reassignTo: optionalRef(input.reassignTo) };
}
