export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

export function validateSignupInput(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 80) {
    errors.push('Name must be between 2 and 80 characters.');
  }
  if (!isValidEmail(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }

  return { valid: errors.length === 0, errors, name, email, password };
}

export function validateLoginInput(body = {}) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (!password) {
    errors.push('Password is required.');
  }

  return { valid: errors.length === 0, errors, email, password };
}

export function validatePredictionInput(body = {}) {
  const errors = [];
  const over = Number(body.over);
  const bucket = typeof body.bucket === 'string' ? body.bucket.trim() : '';

  if (!Number.isInteger(over) || over < 1 || over > 50) {
    errors.push('Over must be a valid positive integer.');
  }
  if (!PREDICTION_BUCKETS.includes(bucket)) {
    errors.push(`Bucket must be one of: ${PREDICTION_BUCKETS.join(', ')}.`);
  }

  return { valid: errors.length === 0, errors, over, bucket };
}

export function validateChatInput(body = {}) {
  const raw = typeof body.text === 'string' ? body.text : typeof body.message === 'string' ? body.message : '';
  const text = raw.trim();

  if (!text) {
    return { valid: false, error: 'Message text cannot be empty.', text: '' };
  }
  if (text.length > 400) {
    return { valid: false, error: 'Message cannot exceed 400 characters.', text };
  }

  return { valid: true, error: null, text };
}

export function validateAskInput(body = {}) {
  const raw =
    typeof body.question === 'string'
      ? body.question
      : typeof body.query === 'string'
        ? body.query
        : typeof body.prompt === 'string'
          ? body.prompt
          : '';
  const question = raw.trim();

  if (question.length < 2) {
    return { valid: false, error: 'Please enter a valid question about the match.', question: '' };
  }
  if (question.length > 500) {
    return { valid: false, error: 'Question cannot exceed 500 characters.', question };
  }

  return { valid: true, error: null, question };
}
