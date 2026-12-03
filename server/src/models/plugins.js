/**
 * Shared JSON shape for every model so the API keeps returning `id` (string)
 * instead of Mongo's `_id`/`__v`, and secrets never leave the server even if a
 * controller forgets to strip them.
 */
const SECRET_FIELDS = ['passwordHash', 'githubToken'];

export function toClientJSON(schema) {
  const transform = (_doc, ret) => {
    if (ret._id !== undefined) {
      ret.id = String(ret._id);
      delete ret._id;
    }
    delete ret.__v;
    for (const field of SECRET_FIELDS) delete ret[field];
    return ret;
  };

  schema.set('toJSON', { virtuals: true, versionKey: false, transform });
  schema.set('toObject', { virtuals: true, versionKey: false });
}
