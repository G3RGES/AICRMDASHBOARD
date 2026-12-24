import { ApiError } from "./ApiError.js";

// Input validation helpers (CodeQL: js/sql-injection-style NoSQL query
// injection + js/regex-injection). User input must never reach a Mongo
// query as an object/array (e.g. { $gt: "" }) or as a raw RegExp pattern.

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export const escapeRegExp = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchRegExp = (value, field = "search") => {
  const text = requireString(value, field, { max: 200 });
  return new RegExp(escapeRegExp(text), "i");
};

export function requireString(value, field, { max = 1000, trim = true } = {}) {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }
  const text = trim ? value.trim() : value;
  if (text.length > max) {
    throw new ApiError(400, `${field} is too long`);
  }
  return text;
}

// Returns undefined when absent/empty so callers can skip the filter.
export function optionalString(value, field, opts) {
  if (value === undefined || value === null || value === "") return undefined;
  return requireString(value, field, opts);
}

export function optionalEnum(value, allowed, field) {
  const text = optionalString(value, field, { max: 100 });
  if (text === undefined) return undefined;
  if (!allowed.includes(text)) {
    throw new ApiError(400, `${field} must be one of: ${allowed.join(", ")}`);
  }
  return text;
}

export function requireObjectId(value, field = "id") {
  if (typeof value !== "string" || !OBJECT_ID_RE.test(value)) {
    throw new ApiError(400, `${field} must be a valid id`);
  }
  return value;
}

export function optionalObjectId(value, field) {
  if (value === undefined || value === null || value === "") return undefined;
  return requireObjectId(value, field);
}

export function requirePlainObject(value, field = "body") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, `${field} must be an object`);
  }
  return value;
}

// Field validators for pickAllowed(). Each returns the sanitized value or
// throws ApiError(400). `undefined` means "not provided" (skipped), except
// nullable fields where explicit null is preserved.
export const v = {
  string:
    (max = 1000) =>
    (value, field) =>
      value === null ? null : requireString(value, field, { max }),
  enum:
    (allowed) =>
    (value, field) => {
      const text = requireString(value, field, { max: 100 });
      if (!allowed.includes(text)) {
        throw new ApiError(
          400,
          `${field} must be one of: ${allowed.join(", ")}`,
        );
      }
      return text;
    },
  number: (value, field) => {
    const num =
      typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : value;
    if (typeof num !== "number" || !Number.isFinite(num)) {
      throw new ApiError(400, `${field} must be a number`);
    }
    return num;
  },
  boolean: (value, field) => {
    if (typeof value !== "boolean") {
      throw new ApiError(400, `${field} must be a boolean`);
    }
    return value;
  },
  date: (value, field) => {
    if (value === null || value === "") return null;
    const text = requireString(value, field, { max: 100 });
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
      throw new ApiError(400, `${field} must be a valid date`);
    }
    return date;
  },
  objectId: (value, field) => {
    if (value === null || value === "") return null;
    return requireObjectId(value, field);
  },
  stringArray:
    (maxItems = 50, maxLen = 100) =>
    (value, field) => {
      if (!Array.isArray(value) || value.length > maxItems) {
        throw new ApiError(400, `${field} must be an array of strings`);
      }
      return value.map((item) =>
        requireString(item, field, { max: maxLen }),
      );
    },
};

// Whitelist-pick + validate fields from a request body. Unknown fields
// (owner, _id, $-operators, ...) are dropped, never passed to Mongo.
export function pickAllowed(body, spec) {
  requirePlainObject(body);
  const out = {};
  for (const [field, validator] of Object.entries(spec)) {
    if (body[field] !== undefined) {
      out[field] = validator(body[field], field);
    }
  }
  return out;
}
