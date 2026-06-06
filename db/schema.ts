import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const tasks = pgTable("tasks", {
  id: serial().primaryKey(),
  title: text().notNull(),
  notes: text().notNull().default(""),
  priority: text().notNull().default("normal"),
  dueDate: text("due_date").notNull().default(""),
  completed: boolean().notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
