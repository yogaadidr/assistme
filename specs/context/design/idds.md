# INA Digital Design System (IDDS): summary

Checked 2026-12-27. Evidence only; nothing here is a requirement until the spec says so.

## Confirmed
- Docs: https://design.inadigital.go.id/getting-started/overview/ (in Indonesian). React guide: https://design.inadigital.go.id/getting-started/code/react/
- React package: `@idds/react` 1.6.74, needs React 18 or newer. Styles package: `@idds/styles` 1.6.43. Both declare the MIT licence on npm.
- Listed components: Accordion, Alert, Avatar, Badge, Breadcrumb, Button, Button Group, Card Content, Charts, Checkbox, Chip, Date Picker, Drawer, Dropdown Menu, File Upload, Loading, Modal, Pagination, Radio Button, Stepper, Tab Menu, Table Cell, Text Input, Toast, Toggle, Tooltip.
- Light and dark modes are supported. A `default` brand theme exists beside the agency themes.
- The React guide recommends Tabler icons.

## Gaps and cautions
- The component list has no rich text or Markdown editor.
- No published breakpoint table was found, so the spec sets its own screen widths.
- The docs describe the system as being for government digital interfaces, and the site footer says "All Right Reserved", while the packages say MIT. No government-only restriction was found; the repository's licence file was not read.
- The exact exported component names must be checked against the package during Plan.

## Package inspection (`@idds/react` 1.6.74, 2026-12-27)
- Exports useful for M1: Alert, Avatar, Badge, BasicDropdown, ActionDropdown, BottomSheet, Breadcrumb, Button, Card, Checkbox, Chip, Drawer, InputSearch, List, Modal, Skeleton, Spinner, Table, TabHorizontal, TextArea, TextField, ThemeToggle, Tooltip, plus toast and confirmation providers.
- `DatePicker` has Indonesian month names and labels built in, and its options include no language setting. Several components also have Indonesian default labels, such as "Batal" and "Tutup"; some can be replaced through options (for example `confirmText`, `cancelText`, `closeLabel`).
- The package names a CommonJS file that it does not contain, so only ES module imports work. Vite uses those.
- Its stylesheet loads the Inter font from Google Fonts.
- The usage guide bundled in the package (`AGENT.md`) disagrees with the package's real types, for example for `Spinner` size and `Avatar`. Trust the types.
