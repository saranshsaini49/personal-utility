import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Generic parent/child tables used only to exercise migrations and foreign keys. */
export const parents = sqliteTable('parents', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
});

export const children = sqliteTable('children', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  parentId: integer('parent_id')
    .notNull()
    .references(() => parents.id, { onDelete: 'cascade' }),
});
