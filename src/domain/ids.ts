import { z } from "zod";

/**
 * Row id (Postgres uuid). z.guid() accepts any 8-4-4-4-12 hex id, as Postgres
 * does; z.uuid() would reject valid-but-not-RFC-4122 ids such as fixed seed ids.
 */
export const idSchema = z.guid({ message: "Invalid id." });

export function isId(value: string): boolean {
  return idSchema.safeParse(value).success;
}
