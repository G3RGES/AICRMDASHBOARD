import { rateLimit } from "express-rate-limit";

// Rate limiting (CodeQL: js/missing-rate-limiting). General API budget is
// generous for a single-user CRM dashboard; auth and AI endpoints are
// stricter (credential stuffing / paid-API abuse).

const jsonHandler = (req, res) => {
  res.status(429).json({
    success: false,
    message: "Too many requests, please try again later",
  });
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: jsonHandler,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  // Successful logins/registrations don't count against the budget;
  // repeated failures do.
  skipSuccessfulRequests: true,
  handler: jsonHandler,
});

export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: jsonHandler,
});
