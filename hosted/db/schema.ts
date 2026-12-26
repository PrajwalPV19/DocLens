import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const limits = sqliteTable("usage_limits", {
  kind: text("kind").primaryKey(),
  period: integer("period").notNull(),
  used: integer("used").notNull()
});
