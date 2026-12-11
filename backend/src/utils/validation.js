const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

function isEmptyValue(val) {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

/**
 * Validates dynamic participant registration submission against event.formFields.
 * Returns { valid, errors, normalizedAnswers, participantName, participantEmail, participantPhone }.
 */
function validateDynamicSubmission(formFields = [], submittedValues = {}) {
  const errors = {};
  const normalizedAnswers = [];
  let participantName = '';
  let participantEmail = '';
  let participantPhone = '';

  const sortedFields = [...formFields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (const field of sortedFields) {
    const rawVal = submittedValues[field.key] ?? submittedValues[field.id];
    const empty = isEmptyValue(rawVal);

    if (field.required && empty) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }

    if (empty) {
      normalizedAnswers.push({
        fieldId: field.id,
        key: field.key,
        label: field.label,
        type: field.type,
        value: field.type === 'checkbox' ? [] : '',
      });
      continue;
    }

    let cleanedVal = rawVal;
    const rules = field.validation || {};

    switch (field.type) {
      case 'short_text':
      case 'long_text': {
        cleanedVal = String(rawVal).trim();
        if (rules.minLength != null && cleanedVal.length < Number(rules.minLength)) {
          errors[field.key] = `${field.label} must be at least ${rules.minLength} characters`;
        } else if (rules.maxLength != null && cleanedVal.length > Number(rules.maxLength)) {
          errors[field.key] = `${field.label} cannot exceed ${rules.maxLength} characters`;
        }
        break;
      }
      case 'email': {
        cleanedVal = String(rawVal).trim().toLowerCase();
        if (!EMAIL_REGEX.test(cleanedVal)) {
          errors[field.key] = `${field.label} must be a valid email address`;
        }
        break;
      }
      case 'phone': {
        cleanedVal = String(rawVal).trim();
        if (!PHONE_REGEX.test(cleanedVal)) {
          errors[field.key] = `${field.label} must be a valid phone number (7-20 digits)`;
        }
        break;
      }
      case 'number': {
        const num = Number(rawVal);
        if (Number.isNaN(num)) {
          errors[field.key] = `${field.label} must be a valid number`;
        } else {
          if (rules.min != null && num < Number(rules.min)) {
            errors[field.key] = `${field.label} must be at least ${rules.min}`;
          } else if (rules.max != null && num > Number(rules.max)) {
            errors[field.key] = `${field.label} cannot exceed ${rules.max}`;
          }
          cleanedVal = num;
        }
        break;
      }
      case 'dropdown':
      case 'radio': {
        cleanedVal = String(rawVal).trim();
        if (Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(cleanedVal)) {
          errors[field.key] = `${field.label} has an invalid option selected`;
        }
        break;
      }
      case 'checkbox': {
        const arr = Array.isArray(rawVal)
          ? rawVal.map((v) => String(v).trim()).filter(Boolean)
          : [String(rawVal).trim()].filter(Boolean);
        if (field.required && arr.length === 0) {
          errors[field.key] = `${field.label} requires at least one selection`;
        } else if (
          Array.isArray(field.options) &&
          field.options.length > 0 &&
          arr.some((item) => !field.options.includes(item))
        ) {
          errors[field.key] = `${field.label} contains an invalid selection`;
        }
        cleanedVal = arr;
        break;
      }
      case 'date': {
        const parsed = new Date(rawVal);
        if (Number.isNaN(parsed.getTime())) {
          errors[field.key] = `${field.label} must be a valid date`;
        } else {
          cleanedVal = String(rawVal).trim();
        }
        break;
      }
      case 'file': {
        cleanedVal = String(rawVal).trim();
        break;
      }
      default:
        cleanedVal = String(rawVal).trim();
    }

    if (!errors[field.key]) {
      normalizedAnswers.push({
        fieldId: field.id,
        key: field.key,
        label: field.label,
        type: field.type,
        value: cleanedVal,
      });

      const lowerKey = field.key.toLowerCase();
      const lowerLabel = field.label.toLowerCase();
      if (!participantName && (lowerKey.includes('name') || lowerLabel.includes('name'))) {
        participantName = String(cleanedVal);
      }
      if (!participantEmail && (field.type === 'email' || lowerKey.includes('email'))) {
        participantEmail = String(cleanedVal);
      }
      if (!participantPhone && (field.type === 'phone' || lowerKey.includes('phone') || lowerKey.includes('mobile'))) {
        participantPhone = String(cleanedVal);
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedAnswers,
    participantName: participantName || 'Participant',
    participantEmail,
    participantPhone,
  };
}

module.exports = {
  EMAIL_REGEX,
  PHONE_REGEX,
  validateDynamicSubmission,
};
