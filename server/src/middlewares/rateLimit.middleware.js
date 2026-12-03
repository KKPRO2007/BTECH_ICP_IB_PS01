import rateLimit from 'express-rate-limit';

function rateLimitResponse(message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    });
  };
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse('Too many authentication attempts. Try again later.'),
});

// PS01 Permission Matrix: Visitors can preview up to 3/hour per IP
export const previewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse(
    'Preview limit reached (3 per hour). Sign up to generate and save your portfolio.'
  ),
});

export const generationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse('Too many generation requests. Please wait a few minutes.'),
});
