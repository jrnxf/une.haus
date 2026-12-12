---
paths:
  - "src/db/**"
  - "drizzle/**"
  - "src/lib/reactions/**"
  - "src/lib/engagement/**"
---

## Database Schema Patterns

Engagement tables follow a consistent pattern for each entity:

- `{entity}Likes` - Composite primary key: `entityId + userId`
- `{entity}Messages` - Comments on the entity
- `{entity}MessageLikes` - Likes on comments

### Message Likes Column Naming

**CRITICAL**: When creating a `{entity}MessageLikes` table, the foreign key column must follow this exact pattern:

```ts
// Good - column name matches the type pattern
export const fooMessageLikes = pgTable("foo_message_likes", {
  fooMessageId: integer("foo_message_id")  // Column name = {type}Id
    .notNull()
    .references(() => fooMessages.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.fooMessageId, t.userId] })]);

// Bad - generic column name breaks the reactions system
export const fooMessageLikes = pgTable("foo_message_likes", {
  messageId: integer("message_id")  // WRONG: must be fooMessageId
    ...
});
```

The reactions system (`src/lib/reactions/fns.ts`) dynamically constructs column names using `` `${type}Id` ``. For `fooMessage` type, it expects `fooMessageId`. A mismatch causes likes to silently fail.
