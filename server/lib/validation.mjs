/**
 * Request validation for employee writes.
 *
 * Mirrors the client-side form rules so the BFF is safe on its own: a request
 * sent straight to the API (bypassing the Angular form) is validated here too.
 */

export const EMPLOYEE_GROUPS = [
  'Engineering',
  'Product',
  'Design',
  'Finance',
  'Human Resources',
  'Marketing',
  'Sales',
  'Operations',
  'Legal',
  'Customer Support',
];

export const EMPLOYEE_STATUSES = ['Active', 'Inactive', 'Probation'];

const USERNAME_PATTERN = /^[a-z0-9._-]{3,}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * @param {unknown} body
 * @param {{ groups?: string[] }} [options] groups currently registered in the
 *   Organization module; defaults to the seeded list
 * @returns {{ value?: object, errors: Record<string, string> }}
 */
export function validateEmployee(body, options = {}) {
  const allowedGroups = options.groups ?? EMPLOYEE_GROUPS;
  const input = body && typeof body === 'object' ? body : {};
  /** @type {Record<string, string>} */
  const errors = {};

  const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
  const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : '';
  const lastName = typeof input.lastName === 'string' ? input.lastName.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const birthDate = typeof input.birthDate === 'string' ? input.birthDate.trim() : '';
  const status = typeof input.status === 'string' ? input.status : '';
  const group = typeof input.group === 'string' ? input.group : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';

  if (!USERNAME_PATTERN.test(username)) {
    errors['username'] =
      'Username minimal 3 karakter, hanya huruf kecil, angka, titik, minus, underscore.';
  }
  if (firstName === '') {
    errors['firstName'] = 'First name wajib diisi.';
  }
  if (lastName === '') {
    errors['lastName'] = 'Last name wajib diisi.';
  }
  if (!EMAIL_PATTERN.test(email)) {
    errors['email'] = 'Format email tidak valid.';
  }
  if (!DATE_PATTERN.test(birthDate) || Number.isNaN(Date.parse(birthDate))) {
    errors['birthDate'] = 'Birth date wajib diisi dengan format yyyy-MM-dd.';
  } else if (birthDate > todayIso()) {
    errors['birthDate'] = 'Birth date tidak boleh melebihi hari ini.';
  }
  if (!EMPLOYEE_STATUSES.includes(status)) {
    errors['status'] = `Status harus salah satu dari: ${EMPLOYEE_STATUSES.join(', ')}.`;
  }
  if (!allowedGroups.includes(group)) {
    errors['group'] = 'Group tidak dikenal.';
  }
  if (description === '') {
    errors['description'] = 'Description wajib diisi.';
  }

  const salary = Number(input.basicSalary);
  if (!Number.isInteger(salary) || salary < 0) {
    errors['basicSalary'] = 'Basic salary harus berupa angka bulat.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors,
    value: {
      username,
      firstName,
      lastName,
      email,
      birthDate,
      basicSalary: salary,
      status,
      group,
      description,
    },
  };
}
