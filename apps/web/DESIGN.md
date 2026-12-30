# Stuttgart Design Guide

**Minimal, spacious, dotted.** Rounded panels on a quiet canvas, one clear action
per screen, and dots as the only ornament. Light mode is pure white with
`#ED4F4E`; dark mode is near-black and warm grey. Coral is a signal, not a surface.

Tokens live in `app/globals.css` (`:root` / `.dark`) and are exposed to Tailwind
through `@theme inline`. **Always use the token classes, never raw palette classes
like `bg-zinc-100` or `text-gray-600`.** Everything must work in light and dark.

## References

| Reference | What we take from it |
| --- | --- |
| https://pin.it/6w0Tdg1Ot (primary) | Near-black rounded panels, mono uppercase labels, dotted step rail, one light button |
| https://pin.it/bPTt7fsDT | Halftone dither, dot-matrix meters, mono figures |

## Principles

1. **Panels on a canvas.** Content sits in bordered, rounded panels with space between them. No shadows on page content.
2. **shadcn first.** Build from `components/ui` and style with tokens. Add a custom component only when shadcn has none.
3. **Accent at 10% or less.** Coral marks the active nav item, one meter per view and chart series 1. Buttons, checkboxes, focus rings and single-measure bars are neutral: the primary button is near-black in light mode and off-white in dark.
4. **Dots carry the character.** Progress, loading and the hero use dots. Don't add other decoration.
5. **Two-tone headlines.** The lead phrase is muted, the subject is ink: "*Good morning,* Mike." Pages opened from the sidebar are titled with their menu name alone ("Clients"), with the sidebar group as the eyebrow.
6. **Number only real steps.** Forms and dialogs number their sections. Read-only screens don't.
7. **Figures are mono** with `tabular-nums`, right-aligned in tables.

## Themes

`next-themes` sets the `dark` class on `<html>`. The choices are Light, Dark and
System (the default), saved per device as `stuttgart:theme`. They appear in the top
bar, the command menu and Profile → Appearance; all read `THEME_OPTIONS` from
`components/layout/theme-toggle.tsx`.

## Color tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--canvas` | `#ffffff` | `#060706` | App background, sidebar |
| `--card` | `#ffffff` | `#1b1a18` | Panels, popovers, inputs |
| `--surface-muted` | `#fafafa` | `#21201d` | Table header, row hover, inset areas |
| `--muted` | `#f4f4f4` | `#282623` | Tab list (light), skeletons |
| `--border` | `#e6e6e6` | `#2e2c28` | 1px hairlines |
| `--input` | `#d9d9d9` | `#3b3833` | Control borders, empty dots |
| `--foreground` | `#060706` | `#f4f2ee` | Primary text |
| `--muted-foreground` | `#666666` | `#a09b92` | Secondary text, labels |
| `--primary` | `#060706` | `#f4f2ee` | The one main button per view |
| `--ring` | `#666666` | `#a09b92` | Focus ring. Neutral, so focus never looks like an error |
| `--brand` | `#ed4f4e` | `#ed4f4e` | The accent, as a fill |
| `--brand-ink` | `#8e0319` | `#f5807d` | The accent, as text |
| `--danger-solid` | `#8e0319` | `#8e0319` | Destructive button |
| `--info` / `--info-soft` | `#1d6678` / `#e5f0f2` | `#74bccd` / `#16292e` | Issued, assigned, in progress |
| `--success` / `--success-soft` | `#3b6b2d` / `#eaf2e5` | `#97c581` / `#202c1b` | Paid, active, credit |
| `--warning` / `--warning-soft` | `#855508` / `#faf0db` | `#e2b25c` / `#342811` | Partial, payable, attention |
| `--destructive` / `--danger-soft` | `#8e0319` / `#fae8ea` | `#f5807d` / `#3b1517` | Errors, unpaid, debit |

- In light mode the canvas, sidebar and panels are all `#ffffff`, so the hairline border does the separating. Never remove it.
- Text on coral is near-black (5.6:1). White on coral is only 3.6:1.
- `accent` is shadcn's neutral hover colour. The coral is `brand`.
- All text tokens meet 4.5:1 on `card`, `canvas`, `surface-muted` and `muted`. Soft tints pair only with their own hue.
- **Status is never `brand`.** Use `info`, `success`, `warning`, `danger` or `neutral` badges.

## Typography

| Role | Spec |
| --- | --- |
| Page title | `heading` (Instrument Sans 400) through `PageHeader`; two-tone except on sidebar pages |
| Panel title | `text-sm font-medium` |
| Display number | `font-mono text-2xl` or `text-3xl font-light tabular-nums`, unit in `text-xs text-muted-foreground` |
| Page eyebrow | `eyebrow` (Geist Mono, uppercase): `Finance · Accounts`. No parentheses |
| Cell label | `eyebrow normal-case tracking-normal`: `Outstanding` |
| Body | `text-sm` Geist Sans |
| Wordmark | `font-bodoni`, logo only |

## Shape and layout

- `--radius` is 0.625rem: `rounded-lg` for panels, `rounded-md` for controls. Only avatars and status dots are round.
- `shadow-card` is only for things that float: dialogs, popovers, menus and the form save bar.
- **`page`** is the root of every screen. Its direct `section`, `dl` and `div` children become panels; add `data-plain` to opt out. **`stack`** is the same column without page padding, for tab content.
- **`page page-fill`** is for table screens: it fills the viewport on `md+` and the table scrolls inside its panel. Phones scroll the page.
- Split cells inside a panel with `cell-grid` plus grid columns. Use at most four columns when a cell holds money.

## Dots

- `DotMeter` (`components/shared/dots.tsx`): any share of a total, e.g. invoice paid or this month against last. `tone="brand"` at most once per view.
- `DotLoader`: loading. `DitherField`: the dashboard hero and sign-in only.
- CSS utilities: `bg-dot-grid` (canvas), `rule-dots` (rail between numbered steps), `mask-dots` (cuts any fill into dots).

## App shell

- **Sidebar** (`components/layout/sidebar.tsx`): shadcn `Sidebar collapsible="icon"`. Collapse with the top-bar button, the rail or ⌘B; the state is saved in the `sidebar_state` cookie. Collapsed items show tooltips. On phones it is a sheet.
- Items and groups come from `data/sidebar-items.ts`; `visibleSidebarGroups` applies the role rules.
- **Notifications** (`/notifications`) shows a count beside its name, or a dot when the sidebar is collapsed: requests waiting for a manager, or answers a general user hasn't seen. Technicians don't have it.
- The company switcher is in the sidebar header, and also on the profile page.
- **Command menu** (⌘K): pages, create actions, vehicles, accounts and themes.
- Programmatic navigation goes through the leave guard, so unsaved forms are protected.

## Components

**Page header** (`PageHeader`): `eyebrow`, `lead` (muted), `title`, `description` (mono) and `actions`. Detail pages pass `back={{ href, label }}` with the destination's real name, never the word "Back". `HeaderFigure` is the figure on the right.

**Buttons**: `default` is the one primary action per view, `outline` is secondary, `ghost` is for Cancel and icons, `destructive` confirms a deletion.

**Words**: one word per idea, in labels, errors, exports and server messages. The displayed and printed invoice (`invoice-preview.tsx` and its template headings) is the exception and keeps its own wording.

- From Account / To Account (in that order, capital A, also in errors and table headings); Client; Vehicle ("Fleet" is only the menu name); Documents (the menu item for trip records, invoices and cash memos, at `/finances`); company, never "workspace"; TIN; Phone; Opening balance; Fitted (parts).
- Trip record for either kind: a Running chart (one vehicle's trips, fuel and the driver's cash) or a Trip series (only trips, any vehicles). Trip for one row. Each kind has its own numbers, so always show the kind with the number: `tripRecordLabel(kind, serialNo)`. A trip's client is labelled Company.
- A trip record's billing status reads Not billed, Partly billed or Billed. Draft only means a trip record that isn't finished: it posts nothing, has no number yet and can't be billed.
- Invoices: Unpaid, Partly paid, Paid. There is no due date, so nothing is ever "Overdue". VAT: Output VAT (sales), Input VAT (purchases). Cash memos: Memo no; "Bill no" is the trip's.
- "New …" opens a form. "Create …" finishes a new record; "Save …" finishes a transaction, a payment, a supplier invoice or an edit.

**Dates**: always `formatDate` ("29 Dec 2026") or `formatDateTime` from `lib/helpers/format-date.ts`, never `toLocaleDateString`. Searches over dates use `dateSearchText`.

**Required and optional fields**: fields are required unless their label ends with `<OptionalMark />` ("(optional)"). No asterisks and no "Optional" placeholders.

**Checks on full-page forms**: `useProblems` with a `findProblems()` keyed by field, each control wrapped in `CheckedField`, and `ProblemCount` in the footer. Saving marks every wrong field and goes to the first; a mark clears once its field is right.

**Tables**: `RuledTable` with `TableCaption` above and `TablePager` below. The header is sticky, mono and uppercase; amounts align right; dates are muted mono. Toolbar controls sit in one `flex flex-wrap gap-2` row, and every select has an `aria-label`. Date filters pass a `placeholder` ("From", "To"). Column functions are called, not mounted, so they can't use hooks: this keeps a dialog opened from a row alive when the data refreshes.

**Tabs**: the shadcn segmented control. Route tabs (Documents) copy its look with links and `aria-current`. Tabs that filter one list (All, Running charts, Trip series) copy it with `aria-pressed` buttons and a count.

**Remembered filters**: a list's dropdowns, dates, filter tabs and sorting use `useSavedState` / `useSavedDate` from `hooks/use-saved-state.ts`, which keep them in local storage per user and company. Search text is not kept. Every filter must show its current value, and the empty message must say when a filter is hiding records. Custom reports keep their filters on the server instead.

**Facts grid**: a `dl` of label and value cells. The key figure is `text-2xl font-light`.

**Forms**: panels with numbered `SectionLabel`s, and a save bar that floats at the bottom (`sticky bottom-4`) with a live mono summary.

**Step forms** (`StepBar`, used by the running chart): for a form too long for one page. One panel set per step, and the last step is a review.
- Next checks only the current step (`check(fields)`). Back never checks and never loses anything.
- A new record can open steps already reached; an edit can open any step and save from any step. Saving opens the first step with a problem.
- Section labels carry no number inside a step, since the bar already does. On phones the bar reads "Step 2 of 5 · Trips" and Cancel is hidden.

**Drafts** (`saveTripRecordDraft`, `OpenDraft`): a new trip record has "Save draft" on every step. It saves the form as typed, unchecked, and is off until something is typed. Drafts top the Trip records list, open in the same form, and are deleted when the record is created.

**Defaults in tables** (`AccountLine`, `useAccountColumn`): when every row normally uses the same account, name it once above the table with "Change". The column opens on Change, or when a row already differs.

**Way back** (`useOrigin`): trip record pages open from many places, so Back and Cancel go to the page the user came from.

**Tick lists** (`TripChecklist`): to pick several of something, list them grouped with checkboxes. The whole line ticks, and each group and the header tick all of theirs.

**Empty pickers** (`NoDrivers`): when a picker has nothing to offer, say why under it, with a button that adds one.

**Repeated rows** (`RowActions`): duplicate, then delete. The copy goes directly below and leaves out what must differ, such as bill, CRN and voucher numbers. A trip's copy starts at the copied trip's end meter. A trip on a cash memo shows a lock in place of delete.

**Pickers that can create** (`VehiclePicker`, `ClientPicker`): type to search; when nothing matches, "New … <typed name>" opens the form and picks the result.

**Dialogs** (`components/shared/ruled-dialog.tsx`): `RuledDialogHeader`, `RuledDialogSection label="01 / Details"` and `RuledDialogFooter summary=…`. The "01 / X" label renders as a step marker with a dotted rail.

**Confirmations** (`components/custom/confirmation-dialog.tsx`)
- Same header and footer as a ruled dialog. It takes `eyebrow`, `lead`, `title`, `description`, `confirmLabel`, `cancelLabel`, `destructive` and `pending`, and defaults to "Discard your changes?".
- It also takes `alternative` (a second way to go on, such as "Keep rows"), `trigger` (renders its own trigger button), `children` (body content), `keepOpen` (stay open while an async confirm runs) and `confirmDisabled`.
- Use it instead of `window.confirm` or a bare `AlertDialog`. Show outcomes such as "Reset link sent" inside its `children` with a `success-soft` / `danger-soft` note, never with `alert()`.

**Row actions** (clickable rows that also have edit/delete)
- Wrap the actions cell in an element that calls `stopPropagation()`. Dialogs portal out, but React events still bubble to the row.
- Row actions are ghost `icon-sm` buttons (edit, delete with a `danger-soft` hover) followed by an `ArrowUpRight` open link.
- On detail pages the same dialogs take `triggerVariant="button"` for outline **Edit details** / **Delete** buttons.

**Company chips** (`CompanyChips`): use wherever companies are listed. Pass `max` in tables to collapse the rest into "+N". Show names, never raw ids.

**Role-gated actions** (`lib/auth/roles.ts`)
- Use `canEditInventory`, `isTechnician`, `isUserAdmin` and `canAccessPath` rather than comparing role strings inline.
- **Hide** an action the role can never take (e.g. edit and delete icons for technicians).
- **Disable with a tooltip** only when it's blocked by state, e.g. "Delete" on a part that's on a vehicle, so the reason is visible.
- Technicians see only Inventory in the sidebar (plus their profile). `RoleGate` replaces any other route with `/inventory`.

**Documents** (invoice preview, print and export): always white paper with their own print styles. They don't follow the theme.

## Charts

- `SERIES_COLORS` in `report-colors.ts` holds eight hues per theme, checked for colour-blind separation on both panel surfaces.
- `accountColors(accounts)` gives those hues to the eight largest balances and grey to the rest. Pass the full account list, never a filtered one, so an account keeps its colour across the page.
- Flows use `FLOW_COLORS`: credits teal, debits coral, net neutral. Tables use `text-success` / `text-destructive` with a + or − sign, and no sign or colour for zero.
- Single-measure bars are `--muted-foreground`.
- Charts with several series have a legend and a table view. With more than four, use `ChartLegendPopover`.

## Domain rules

**Paid client invoices** (`clients/[id]/invoices/[invoiceId]`)
- A paid invoice and its payments are locked for general users, and the server enforces it. `InvoiceLockNotice` says why and offers **Ask to change it**.
- Admins and managers answer on Notifications with **Approve** or **Decline** (reason optional). An approval opens that one invoice to that one user for 24 hours (`INVOICE_CHANGE_HOURS`).
- Admins and managers change paid invoices directly. Requests, answers and changes are all in the audit log.

**Invoice settings** (Settings → Organization → Invoices)
- **Invoice number code** goes into new numbers (`26DEC_DMKT_0124`; empty gives `26DEC_0124`). **Cheques payable to** prints on every invoice, or the company's name when empty.

**Amounts over the limit**
- Keep what was typed, show the reason under the box and disable Save. Never rewrite the number.

**Inventory** (`app/(main)/inventory`)
- A table screen with a status chip per part: In stock `success`, Assigned `info`, Scrapped `neutral`.
- The assigned vehicle shows as a mono `info` chip, linking to the vehicle for roles that can open Fleet.
- Removing a part from a vehicle happens only on the vehicle page, through a dialog that asks: return to stock, or mark as scrapped.

**VAT-inclusive amounts** (`lib/invoices/money.ts`)
- When someone enters a total *including* VAT, show the split live beneath it: **Bill amount** and **VAT (18%)** in a two-cell `surface-muted` grid.
- Use `splitVatInclusive(total)`, where VAT = total − bill, so the parts always add back to the total.
- A supplier's tax invoice number is recorded as printed: any characters, up to 50 (`validateTaxInvoiceNo`), stored upper-case with single spaces. When it isn't 15 long, `taxInvoiceNoWarning` shows a `text-warning` note under the box; it never stops the save.

**VAT tab** (Reports → VAT, `app/(main)/reports/components/vat`)
- Quarters follow the Sri Lankan tax year: 1 April start, Q1 Apr–Jun (`lib/vat/quarters.ts`).
- VAT counts by **invoice date**. Client invoices are outgoing VAT; supplier invoices are incoming VAT.
- Always show the formula next to VAT figures: "Due VAT = Outgoing VAT − Incoming VAT".
- **Statuses:**
  - Upcoming / In progress: `info` or `neutral`
  - Payable: `warning`
  - Part paid: `info`
  - Paid: `success`
  - Refundable and Nil: `neutral`
- A negative due shows as `−` with a Refundable chip and is not carried forward.
- VAT payments post a `debit` to the paying account, tagged `vat-payment`.

**Suppliers** (`app/(main)/suppliers`)
- Mirrors Clients: register, detail with a facts grid, invoices table, and invoice detail with Items + Payments.
- Payments move money **from** one of our accounts **to** the supplier account.
- Tax invoice numbers are unique across all suppliers, enforced with claim docs in a transaction.

## Do / Don't

- ✅ Token classes. ❌ `bg-white`, `bg-zinc-100` (except in printed documents).
- ✅ One primary button per view. ❌ Several competing.
- ✅ Coral as a signal. ❌ Coral on secondary buttons, backgrounds, gradients or status badges.
- ✅ Check every change in light, dark, collapsed sidebar and at 390px.
