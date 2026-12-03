import { sql } from "drizzle-orm";
import { timestamp } from "drizzle-orm/pg-core";

/** `created_at` / `updated_at` como en la v1. Los servicios fijan `updated_at` con la hora de la transacción. */
export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => sql`now()`),
};
