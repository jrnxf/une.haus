---
paths:
  - "src/routes/**/*.tsx"
  - "src/components/**/*.tsx"
  - "src/views/**/*.tsx"
---

## UI Guidelines

### Routes Must Be Navigable

When creating a new route, always ensure there's a way to navigate to it from the existing UI. Add buttons, links, or menu items so users can reach the new page by clicking around. Never create orphan routes.

### Copy / Static Text

All user-facing static text (labels, banners, descriptions, placeholder text) must use **lowercase**. Do not capitalize the first letter of sentences or button labels.

```tsx
// Good
<p>viewing older messages</p>
<Button>jump to latest</Button>

// Bad
<p>Viewing older messages</p>
<Button>Jump to latest</Button>
```

### Button Labels

- Use single-word labels: "Create", "Save", "Delete", "Edit"
- Do NOT add icons to buttons unless explicitly requested
- Do NOT use multi-word labels like "Add Element" or "Create Thing"

```tsx
// Good
<Button asChild>
  <Link to="/elements/create">Create</Link>
</Button>

// Bad - multi-word label
<Button>Add Element</Button>

// Bad - icon without being asked
<Button>
  <Plus className="size-4" />
  Create
</Button>
```

### Button Sizing

Primary action buttons use **default size** - not `size="sm"`:

- Use default button size for primary page actions (filters, create, etc.)
- Reserve `size="sm"` for inline/secondary contexts (back navigation, compact toolbars)

### Forms

- Forms should be on their own dedicated route/page
- Do NOT put forms in dialogs unless explicitly requested
- Create separate `/create` or `/edit` routes for form pages

### Admin Buttons

Admin functionality should use a consistent UI pattern: a secondary icon button with the Shield icon.

```tsx
import { ShieldIcon } from "lucide-react";

// For admin dropdown menus
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="secondary" size="icon">
      <ShieldIcon className="size-4" />
    </Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    {/* Admin actions */}
  </DropdownMenuContent>
</DropdownMenu>

// For admin toggle buttons
<Button
  variant={adminMode ? "default" : "secondary"}
  size="icon-xs"
  onClick={() => setAdminMode(!adminMode)}
>
  <ShieldIcon className="size-3.5" />
</Button>
```

Canonical examples:

- `src/routes/_authed/tourney/create.tsx` - Admin dropdown menu
- `src/routes/vault/$videoId/edit.tsx` - Admin label with ShieldIcon
