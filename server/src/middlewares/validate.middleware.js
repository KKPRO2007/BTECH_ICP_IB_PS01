import { ZodError } from 'zod';
import { ApiError } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    try {
      req.body = schema.parse(req.body ?? {});
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          new ApiError(
            400,
            'VALIDATION_ERROR',
            err.errors[0]?.message || 'Invalid request payload.',
            err.errors.map((e) => ({
              field: e.path.join('.'),
              message: e.message,
            }))
          )
        );
      }
      next(err);
    }
  };
}
