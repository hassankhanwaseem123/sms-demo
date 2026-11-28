import mongoose, { Schema, SchemaDefinition } from 'mongoose';

/**
 * Shared schema options. Every tenant-owned collection uses timestamps and
 * soft-delete fields so that nothing is ever hard-deleted by accident.
 */
export const schemaOptions: mongoose.SchemaOptions = {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
};

export const baseFields: SchemaDefinition = {
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null },
};

export const schoolRef = {
  type: Schema.Types.ObjectId,
  ref: 'School',
  required: true,
  index: true,
};

/** Apply common indexes + soft-delete helpers to a tenant schema. */
export function applyTenantIndexes(schema: Schema, extra: [Record<string, 1 | -1>, ...Record<string, unknown>[]][] = []) {
  schema.index({ schoolId: 1, isDeleted: 1 });
  for (const args of extra) {
    schema.index(args[0], args[1] as mongoose.IndexOptions);
  }
  schema.methods.softDelete = function softDelete(this: { isDeleted: boolean; deletedAt: Date }) {
    this.isDeleted = true;
    this.deletedAt = new Date();
    return this.save();
  };
}

/** Register a model once (protects against Next.js hot-reload overrides). */
export function registerModel<T = unknown>(name: string, schema: Schema<T>) {
  return (mongoose.models[name] as mongoose.Model<T>) || mongoose.model<T>(name, schema);
}

export const objectId = Schema.Types.ObjectId;
export const Mixed = Schema.Types.Mixed;
