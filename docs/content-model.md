# Content model: what is editable from the admin

Adel decides, item by item, what the admin can edit. The agent asks during front-end work and
records each answer here. "Admin" items have English and Arabic values and are read through the
storefront's content layer; "Code" items change only with a code change.

Already decided (docs/decisions.md): hero slides, sale banner, top-bar line and "Picked for you"
are admin-editable; section order and layout stay in code.

| Section | Item | Admin or code | Notes | Decided |
|---|---|---|---|---|
| Hero | Slides (photo, caption) | Admin | | 2026-12-05 |
| Top bar | Sale line and rotating lines | Admin | | 2026-12-05 |
| Sale banner | Photos, title, text, link, end date | Admin | | 2026-12-05 |
| Picked for you | Which products | Admin | | 2026-12-05 |
| Rooms, Storage, Textiles & Decor | Which rooms/categories and collections exist, their order, photo, EN/AR name, visibility | Admin | Adel can add new rooms and collections; nothing hard-coded | 2026-12-05 |
| Navigation and footer | Room/collection links | Admin | Follow the admin's categories | 2026-12-05 |
| Reviews | Which approved reviews show on the homepage | Admin | Placeholders until the reviews module exists | 2026-12-05 |
| Layout | Section order and design | Code | | 2026-12-05 |
