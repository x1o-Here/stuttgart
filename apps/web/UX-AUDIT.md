# UX audit

Where the app is confusing, gets in the way, or leaves people guessing: wording, steps, fields, errors and empty screens.

- **Date:** 29 December 2026, on `core/revamp-ux` at `1021d3d`
- **Method:** a review of the labels, fields, checks and messages in the code, plus the main screens viewed with sample data. No users were interviewed, so severity is a judgement. Confirm the top items with the people who enter data every day.
- **Status:** X1 to X8 and X10 were fixed on 29 December 2026, and T1 to T6, T8, T9, A1, A2, A5 to A10, I1 to I12, I14 to I17, S1, S3, S5, R1 to R9 and M1 to M4 on 30 December 2026. They are marked **Fixed** below. Their descriptions and line numbers show the app as it was before. Everything else is still open.

**Severity**

- **High:** blocks a task, risks wrong records, or fails without saying so.
- **Medium:** slows people down or is easily misread.
- **Low:** polish.

Paths are relative to `apps/web/app/(main)/` unless they start with `components/`, `packages/` or `(auth)/`.

---

## 1. Fix these first

| # | Problem | Finding |
|---|---|---|
| 1 | **Fixed.** Typing a date by hand changes it while you type, and can save the wrong year. | [X1](#2-problems-found-across-the-whole-app) |
| 2 | **Fixed.** Many saves and deletes fail without any message. The dialog just stays open. | [X2](#2-problems-found-across-the-whole-app) |
| 3 | **Fixed.** Once a client invoice is fully paid, a wrong payment can't be corrected or removed in the app. | [I1](#6-clients-and-client-invoices) |
| 4 | "Receipts Account" is where the money leaves from. It reads the wrong way round. | [T1](#4-recording-transactions) |
| 5 | **Fixed.** A running chart can't be saved until you delete an empty advance row and type 0 for Bata. | [R1, R2](#8-running-charts-trips) |
| 6 | **Fixed.** A user's role or companies can't be changed after the invite. | [U1](#11-users-employees-and-sign-in) |
| 7 | **Fixed.** Supplier invoice numbers must be exactly 15 characters, but the page says to copy the number as printed. | [S1](#7-suppliers-and-supplier-invoices) |
| 8 | **Fixed.** When a list fails to load, it looks empty, or shows zero outstanding. | [X3](#2-problems-found-across-the-whole-app) |
| 9 | **Fixed.** Every client invoice asks for cheques to "D.M.K TRANSPORT (PVT) LTD", whichever company issued it. | [I2](#6-clients-and-client-invoices) |
| 10 | **Fixed.** Sign-in has no "Forgot password", and blames the password for every failure. | [U2, U3](#11-users-employees-and-sign-in) |

---

## 2. Problems found across the whole app

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| X1 | High · **Fixed** | Date boxes accept typing, but each keystroke is read as a full date and rewritten. Typing `1` becomes "January 01, 2001". Typing `29/12/2026` ends as "February 01, 2001912/2026", and 1 February 2001 is kept as the date. | An entry can be saved in the wrong year. Only the calendar button is safe. | Read the date when the user leaves the box or presses Enter. Accept day/month/year. Show an error if it can't be read. | `components/shared/calendar-popover.tsx:47`, `:59` |
| X2 | High · **Fixed** | If saving fails, the button returns to normal and nothing is said. This affects adding, editing and deleting transactions; adding accounts; adding and editing clients; saving vehicles, companies and custom reports; editing and deleting list entries; deleting client invoices and their payments; and changing client, supplier or company status. | People retry, risking duplicates, or leave thinking it saved. The server often sends a useful reason (such as `"Cleaner" is the role of 3 employees. Change their role first.`) that is never shown. | Show the server's message in the dialog, as the supplier and inventory dialogs already do. | [Full list](#appendix-actions-that-fail-silently) |
| X3 | High · **Fixed** | If loading fails, Clients shows "0 active · 0 in total", LKR 0.00 outstanding and "No clients match this search." Users says "No users yet." and the audit log "No audit entries match these filters." A client record that can't load says it "doesn't exist". | A connection problem looks like missing data or a zero balance. | Add a separate "Couldn't load clients. Try again." state with a retry button. Never show totals that didn't load. | `clients/page.tsx:14`, `clients/[id]/page.tsx:23`, `users/components/users-table.tsx:67`, `users/components/audit-logs-table.tsx:88` |
| X4 | Medium · **Fixed** | Nothing confirms that a save worked. The dialog closes and the new row may be hidden by a filter or sorted out of view. | People scroll to check, or enter it again. | Show a short message: "Transaction recorded · LKR 48,250.00", with a link to open it. | No message component exists in the app |
| X5 | Medium · **Fixed** | Required and optional fields look the same. Only invoice table columns use `*`. | People find out what is required by failing to save. | Mark optional fields "(optional)" everywhere. | All forms |
| X6 | Medium · **Fixed** | In eight dialogs, an error stays on a field after it is fixed, until you press save again. | It looks as if the correction was rejected. | Check the field again as it changes. | `reValidateMode: "onSubmit"`, e.g. `components/logistics/add-transaction-dialog.tsx:44` |
| X7 | Medium · **Fixed** | Long forms show one error at a time, at the bottom of the page, without marking the field. | On a chart with ten trips, "Enter whole-number start and end meters for trip 7" means hunting for the row. | Mark every wrong cell, scroll to the first, and list the total. | `running-charts/components/running-chart-form.tsx:395`, `clients/[id]/components/create-invoice-form.tsx:812` |
| X8 | Medium · **Fixed** | Lists show dates in the browser's format (12/29/2026 on a US-English setup), while date boxes say "December 29, 2026". | 05/12 can be read as 5 December or 12 May. | Use one unambiguous format everywhere: "29 Dec 2026". | `components/shared/calendar-popover.tsx:26` and the list columns |
| X9 | Medium | Disabled buttons explain themselves only in a hover tooltip, or not at all. A paid invoice's Edit and Delete gave no reason (fixed with I1). | Touch users never see the reason. | Put the reason in a line of text beside the action. | `clients/[id]/invoices/[invoiceId]/page.tsx:170`, `:182` |
| X10 | Low · **Fixed** | Titles are split into styled phrases: "Clients and receivables.", "Employees and their accounts.", "Team and access." | The page name differs from the menu item that opened it. | Use the menu name as the title. | Page headers |

---

## 3. Words that change from screen to screen

**Fixed** on 30 December 2026 in menus, labels, errors, exports and server messages. The displayed and printed invoice keeps its original wording on purpose.

| Idea | Words used today | Use |
|---|---|---|
| Account money leaves | Receipts Account, Debiting account, Debiting From, From (debiting), From account, Paid from | **From Account** |
| Account money enters | Payments Account, Crediting account, Crediting To, To (crediting), To account | **To Account** |
| Someone we bill | Client, Customer | **Client** |
| Vehicle | Vehicle, Vehicle no, Vehicle number, Fleet | **Vehicle**, with **Fleet** only as the menu name |
| Trip record | Running chart, chart, Trips (tab name), Journey record | **Trip record** for either kind: **Running chart** or **Trip series** (only trips). **Trip** for one row. |
| Client invoice, fully paid | Complete, Paid | **Paid** |
| Part paid | Partial (clients), Partly paid (suppliers), Part paid (VAT) | **Partly paid** |
| Not paid yet | Issued (clients), Unpaid (suppliers) | **Unpaid** |
| VAT on sales / purchases | Outgoing / Incoming VAT, output / input VAT | **Output VAT (sales)** / **Input VAT (purchases)** |
| Tax number | VAT No (clients), TIN (suppliers, companies) | **TIN** |
| Phone | Contact No, Contact, Telephone, Telephone no | **Phone** |
| Starting balance | Opening balance, Initial balance (same dialog) | **Opening balance** |
| Making a new record | New, Add, Create, Register, Record, Submit, Invite | **New …** to open, **Save** or **Create** to finish |
| Part on a vehicle | Assigned, Fitted, On a vehicle | **Fitted** |

"Bill no" has the opposite problem: one label for two things. It is the cash memo's own number and also the trip's bill number, shown on the same page (`cash-memos/components/cash-memo-form.tsx:225` and `:326`). **Fixed:** the memo’s own number is now **Memo no**.

"Company" also has two meanings: the business you are signed in to, and a free-text column on each trip. **Decided:** both stay "Company".

---

## 4. Recording transactions

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| T1 | High · **Fixed** | The form asks for "Receipts Account → Payments Account". Money is taken **from** Receipts and added **to** Payments. Errors for the same fields say "Debiting account" and "Crediting account". | "Receipts" suggests money coming in. A wrong guess reverses the entry on both accounts. | "From Account" and "To Account", with the same words in errors and table headings. | `components/logistics/transaction-form-fields.tsx:242`, `:270`, `:31` |
| T2 | High · **Fixed** | An amount of 0, or the same account on both sides, passes the form's own check. The server rejects both, and its message is now shown (X2). | The user only finds out after pressing save. | Check both in the form: "Enter an amount above 0" and "Choose two different accounts". | `components/logistics/transaction-form-fields.tsx:33` |
| T3 | Medium · **Fixed** | Amount and voucher number start at 0. The "0.00" and "0001" examples never show. | Typing can leave stray zeros, and voucher 0 gets saved by accident. | Start both empty. | `components/logistics/add-transaction-dialog.tsx:38`, `:40` |
| T4 | Medium · **Fixed** | Voucher number has no suggestion, although invoices, charts and memos all suggest the next number. | People must look up the last voucher. | Suggest the next number, or mark it optional. | `components/logistics/transaction-form-fields.tsx:104` |
| T5 | Medium · **Fixed** | Transactions made by an invoice, payment or running chart have no actions menu, and no reason is given. | It looks like a missing permission. | Show "From invoice 26DEC_DMKT_0016" with a link. | `components/logistics/transaction-actions.tsx:98` |
| T6 | Medium · **Fixed** | A filter button reads "Active". Its menu lists ledger states with no explanation. | "Active" doesn't say what is hidden. | "Hide corrected and deleted entries", as an on/off choice. | `components/logistics/transactions-tag-filter.tsx:47` |
| T7 | Medium | Transactions live only on the Dashboard. The menu has no "Transactions" item. | The most used list has no obvious home. | Add **Transactions** to the menu and keep a short recent list on the Dashboard. | `data/sidebar-items.ts` |
| T8 | Low · **Fixed** | Search says "description or amount", but also looks at names, vouchers and dates. | Useful searches go undiscovered. | "Search transactions". | `components/logistics/data-table.tsx:131` |
| T9 | Low · **Fixed** | The Sort button never shows the current order. | You must open it to check. | "Sort: Newest first". | `components/shared/transactions-sort-popover.tsx:50` |

---

## 5. Accounts and reports

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| A1 | Medium · **Fixed** | Accounts opens on "All (excl. Client & Supplier)", next to a second choice, "All account types". | A client's account seems to be missing. | Label the default "Main accounts" and show "13 client and supplier accounts hidden · Show". | `accounts/page.tsx:143` |
| A2 | Medium · **Fixed** | The menu has both "Accounts" and "Finances". Finances holds running charts, invoices and cash memos. | The two names mean nearly the same thing, and trips are hard to find. | Rename Finances to **Documents**, or give trips and invoices their own items. **Decided:** Documents. The address stays `/finances`. | `data/sidebar-items.ts` |
| A3 | Medium | Account names such as "EMP_Kamal Silva" and "Vehicle (WP LA-1234)" appear in pickers, mixed with bank and cash accounts. | They look like system codes, and the right account is harder to spot. | Group pickers by type and show plain names: "Kamal Silva · Employee". | `packages/shared/src/constants/client-account.ts:52` |
| A4 | Medium | Balances below zero are red, with no explanation. For Sales or a supplier, a negative balance is normal. | Healthy accounts look like problems. | Explain in words: "You owe LKR 45,000" or "Client owes LKR 45,000". | `accounts/[id]/page.tsx` |
| A5 | Medium · **Fixed** | There is no way to rename an account or change its type once created. | A typo is permanent. | Add an edit action for accounts created by hand. | `accounts/components/add-account-dialog.tsx` |
| A6 | Medium · **Fixed** | With "All accounts" chosen, each transfer adds the same amount to credits and debits, so "Net cash flow" stays at or near 0. | The headline figure says nothing by default. | Hide it for all accounts, or count only cash and bank accounts. **Decided:** hide it for all accounts, also in the 12-month chart and the department table. | `reports/components/reports-summary-cards.tsx:69` |
| A7 | Medium · **Fixed** | "Save filters" on a custom report changes the report for everyone who opens it. Nothing says so. | One person's view replaces another's. | "Save as default view" with a confirmation. | `reports/[id]/page.tsx:345` |
| A8 | Low · **Fixed** | A new custom report starts with today as both From and To. | Saved unchanged, it covers a single day. | Start with this month. | `reports/components/add-custom-report-dialog.tsx` |
| A9 | Low · **Fixed** | On custom reports, choosing several statuses changes the filter button to "Displaying". | It says nothing about what is shown. | "2 statuses", as on the Dashboard. | `reports/[id]/page.tsx:289` |
| A10 | Low · **Fixed** | Sharing says "Anyone with access to this workspace can open the link." | The app calls it a company, never a workspace. | "Anyone who can sign in to this company can open it." | `reports/[id]/components/share-report-dialog.tsx:54` |

---

## 6. Clients and client invoices

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| I1 | High · **Fixed** | When the last payment is recorded, the invoice locks. Its payments can't be edited or deleted, and neither can the invoice. | One wrong amount or account can't be put right. The supplier side has no such lock, and the server allows the correction. | Keep payment actions available on paid invoices, with a clear confirmation. **Decided:** a paid invoice stays locked. A general user asks with a reason, and the request goes to the managers' Notifications. An approval opens that invoice to that user for 24 hours. Admins and managers change it directly. | `clients/[id]/invoices/[invoiceId]/components/invoice-payments-table.tsx:89`, `:159`, `:166` |
| I2 | High · **Fixed** | The printed invoice always asks for cheques to "D.M.K TRANSPORT (PVT) LTD". | Another company's clients are told to pay the wrong business. | Use the company's name, or a "Cheques payable to" field in Settings. **Decided:** both. The setting wins, and the company's name prints when it is empty. | `clients/[id]/components/invoice-preview.tsx:306` |
| I3 | High · **Fixed** | New clients must have a VAT number, an address and a contact number. | Clients not registered for VAT can't be added without inventing a number. | Require only the name. | `packages/shared/src/schemas/clients.ts:5` |
| I4 | Medium · **Fixed** | Ticking a cash memo adds its trips with quantity and rate empty. Every row must be filled in by hand. | Ten trips means twenty more boxes. | Start quantity at 1 and offer "Apply rate to all rows". | `clients/[id]/components/create-invoice-form.tsx:262` |
| I5 | Medium · **Fixed** | An incomplete row says "Complete the default fields in row 3." | "Default fields" isn't a term users know. | Name them: "Row 3 needs a vehicle and a rate." | `clients/[id]/components/create-invoice-form.tsx:367` |
| I6 | Medium · **Fixed** | "Overdue" is offered as a filter and counted in Analytics, but invoices have no due date and nothing marks them overdue. The Draft and Cancelled filters also find nothing: new invoices aren't drafts, and deleted ones are hidden. | "0 overdue" is false reassurance. | Add a due date, or remove the figure and the three filters. **Decided:** remove them. | `clients/[id]/components/invoices-status-filter.tsx:18`, `clients/[id]/analytics/page.tsx:420` |
| I7 | Medium · **Fixed** | Typing a payment above the balance replaces it with the maximum. | Typing 50000 on a 4,500 balance leaves 4500 in the box, ready to save. | Keep what was typed and show the error. **Decided:** and don't let it be saved. | `clients/[id]/invoices/[invoiceId]/components/invoice-payment-dialog.tsx:401` |
| I8 | Medium · **Fixed** | Client payments start empty. Supplier payments start with the full amount, and that dialog opens by itself after saving. | The same task behaves in two ways. | Fill in the outstanding amount in both. | `clients/[id]/invoices/[invoiceId]/components/invoice-payment-dialog.tsx:137` |
| I9 | Medium · **Fixed** | Documents → Invoices has no "New invoice" button. An empty list says to go to a client's page. | The natural place to start is a dead end. | Add the button, with a client picker as the first step. | `finances/invoices/page.tsx:42` |
| I10 | Medium · **Fixed** | Lists under Documents have no search, filter or sort. | Finding one memo among hundreds means scrolling. | Add search and a status filter to all three. | `finances/components/finance-section.tsx` |
| I11 | Medium · **Fixed** | With no clients at all, the list says "No clients match this search." | It suggests a search is active. | "No clients yet. Add the first one." | `clients/components/data-table.tsx:63` |
| I12 | Medium · **Fixed** | Every new number uses the code DMKT, for example `26JUL_DMKT_0124`, and must end in its running number. | Other companies must retype it each time. | Make the code a company setting. **Decided:** Settings → Organization → Invoices. Existing companies keep DMKT; new ones start without a code. | `packages/shared/src/invoices/invoice-number.ts:9` |
| I13 | Medium | The template dialog mixes column names, types, order, signatures and a formula builder. It sends people to "Users → Companies", which only admins and managers can open. | Changing a signature name means passing a formula editor. | Split into Columns, Signatures and Calculation. Link to Settings → Organization. | `clients/[id]/template/components/edit-invoice-template-dialog.tsx:336` |
| I14 | Low · **Fixed** | Signature boxes are called "Left label", "Left name", "Right label" and "Right name", as placeholders that vanish when filled. | You can't tell which is which afterwards. | Visible labels: "Left signature: title" and "Left signature: name". | `clients/[id]/template/components/edit-invoice-template-dialog.tsx:484` |
| I15 | Low · **Fixed** | Payments can be filtered by "Half or more" and "Under half". | Half of what isn't stated. | Remove it, since most invoices have few payments. | `clients/[id]/invoices/[invoiceId]/components/invoice-payments-table.tsx:264` |
| I16 | Low · **Fixed** | Deleting says it is "cancelled and removed" and "can't be undone from the list". | It hints at an undo elsewhere, and there is none. | "The invoice is deleted and its number can't be restored. This can't be undone." Check the number rule first. | `clients/[id]/invoices/[invoiceId]/components/delete-invoice-dialog.tsx:74` |
| I17 | Low · **Fixed** | The printed invoice ends "Thanking you / Your faithfull". | A spelling mistake on a document clients see. | "Yours faithfully". | `clients/[id]/components/invoice-preview.tsx:312` |

---

## 7. Suppliers and supplier invoices

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| S1 | High · **Fixed** | The page says "Record the supplier's invoice exactly as printed", but the number must be exactly 15 characters. | Any other number must be padded or cut, so it no longer matches the paper. | Accept the number as printed. If 15 characters matters for tax, warn and still allow saving. **Decided:** accept up to 50 characters as printed. Other lengths than 15 show a note, for VAT-registered companies only. | `suppliers/components/supplier-invoice-form.tsx:183`, `:231` |
| S2 | Medium | The number must be unique across all suppliers. | Two suppliers can use the same number, and the second can't be saved. | Require it to be unique per supplier. | `suppliers/components/supplier-invoice-form.tsx:231` |
| S3 | Medium · **Fixed** | TIN, address, type and contact number are all required. | A one-off purchase needs details nobody has. | Require only name and type. **Decided:** only the phone is optional. | `packages/shared/src/schemas/ledger.ts:99` |
| S4 | Medium | Items have a description and quantity but no price, next to one total. | It looks as if the prices were forgotten. | Say "Prices aren't needed. Only the total is recorded." | `suppliers/components/supplier-invoice-form.tsx` |
| S5 | Low · **Fixed** | The buttons say "Submit a tax invoice" and "Submit invoice". | "Submit" sounds like sending it for approval. | "Add supplier invoice" and "Save invoice". **Decided:** "New supplier invoice", because "New …" opens every form, and "Save invoice". | `suppliers/components/supplier-invoice-form.tsx:178`, `:405` |

---

## 8. Running charts (trips)

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| R1 | High · **Fixed** | A new chart starts with an empty advance row. Left empty, saving fails with "Enter the date and an amount above zero for advance 1." An empty fuel row is ignored. | Trips without an advance can't be saved until the row is deleted, and nothing says so. | Ignore empty advance rows, as with fuel. | `running-charts/components/running-chart-form.tsx:252`, `:431` |
| R2 | High · **Fixed** | The Bata row can't be removed and must have an amount. With no Bata, you must type 0. | Another failed save with an unhelpful reason. | Treat empty as 0. | `running-charts/components/running-chart-form.tsx:436`, `:1095` |
| R3 | High · **Fixed** | The whole chart must be complete before it can be saved. There is no way to save a part-filled one. | If a figure is missing, the only choices are to wait or to lose what was typed. | Add "Save draft", which posts nothing to the accounts. | `running-charts/components/running-chart-form.tsx` |
| R4 | Medium · **Fixed** | The last step says "It's credited, and Vehicle (WP LA-1234) is debited." | Bookkeeping words at the moment someone must choose. | "Nimal has LKR 2,500 left. Where does it go back to?" | `running-charts/components/running-chart-form.tsx:1178` |
| R5 | Medium · **Fixed** | Trip rows hold 11 columns plus an action, so they scroll sideways. Bill no and the meters can be off screen on a laptop. | Fields get missed. | Show each trip as a two-line row, or group the optional fields. | `running-charts/components/running-chart-form.tsx:703` |
| R6 | Medium · **Fixed** | Every fuel, advance and expense row shows an account picker, already set to a default. | It suggests a decision is needed on every row. | Show the default once, with "Change" where needed. | `running-charts/components/running-chart-form.tsx` |
| R7 | Medium · **Fixed** | Driver lists only employees whose role is Driver. If there are none, the list is empty with no hint. | A dead end for a new company. | "No drivers yet. Add an employee with the Driver role." | `running-charts/components/running-chart-form.tsx:176`, `:650` |
| R8 | Medium · **Fixed** | A chart started from Documents shows "Dashboard" as the way back, and Cancel goes there. | You lose your place. | Return to where the user started. | `running-charts/components/running-chart-form.tsx:532`, `:586` |
| R9 | Medium · **Fixed** | Charts read Draft, Partial or Complete, but this means "trips on a cash memo", not "chart finished". | "Draft" sounds unsaved, though the money is already posted. | "Not billed", "Partly billed", "Billed". | `packages/shared/src/running-charts/status.ts:17` |
| R10 | Low | Fuel use is shown as litres per km, for example 0.312. | It is hard to judge at a glance. | Show km per litre. | `running-charts/components/running-chart-form.tsx` |
| R11 | Low | "Fuel loss (litres)" and "(amount)" don't say how to measure the loss, or whether it affects the accounts. | People will fill them in differently. | Add a line of help, once the rule is agreed. | `running-charts/components/running-chart-form.tsx:935` |

---

## 9. Cash memos

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| M1 | Medium · **Fixed** | A memo on an invoice says "delete the invoice to change this memo". An invoice with payments can't be deleted. Until the invoice is fully paid, it is enough to edit it and untick the memo, but the message doesn't say so. | It points people to a drastic step that often isn't possible. | "On invoice 26DEC_DMKT_0016. Edit that invoice and untick this memo to change it." **Done:** unticking now asks each time whether to remove the memo's rows or keep them, since rows left behind could be billed twice. For paid invoices, a manager's approval may be needed first (I1). | `cash-memos/[id]/page.tsx:23`, `cash-memos/components/cash-memo-actions.tsx:96` |
| M2 | Medium · **Fixed** | Each trip needs two pickers: the chart, then the trip. | Ten trips take twenty choices. | List the vehicle's unbilled trips with checkboxes. | `cash-memos/components/cash-memo-form.tsx:320` |
| M3 | Medium · **Fixed** | Changing the vehicle clears all chosen trips without asking. | One wrong click loses the work. | Ask first: "Changing the vehicle removes 6 trips." | `cash-memos/components/cash-memo-form.tsx:271` |
| M4 | Medium · **Fixed** | "This vehicle has no trips left to bill." is shown without a next step. | It is unclear whether the chart is missing or already billed. | Add "New trip record" for this vehicle. | `cash-memos/components/cash-memo-form.tsx:313` |

---

## 10. Fleet and inventory

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| F1 | High | Technicians can fit a part to a vehicle but can't take it off. Removal is only on the vehicle page, which they can't open. | A wrong choice needs someone else to fix. | Add "Remove from vehicle" to the inventory list, if technicians should have it. | `inventory/page.tsx:168`, `inventory/components/delete-part-dialog.tsx:59` |
| F2 | Medium | Everyone else must also leave Inventory and open the vehicle to remove a part. | Fitting and removing happen in different places. | The same fix as F1. | `inventory/page.tsx:168` |
| F3 | Medium | Each part ID is one physical item, with no quantity. | Twenty identical filters means twenty entries. | Allow a quantity for consumables, or "Add several". | `inventory/components/part-dialog.tsx` |
| F4 | Medium | The vehicle page shows "Total moved": every transaction for the vehicle added together, whatever the direction. | It is neither cost nor income. | Show "Total cost this month". | `fleet/[id]/page.tsx:175` |
| F5 | Low | The tab "Trips" opens a table called "Running charts". | It looks like the wrong page. | Name the tab "Running charts". | `fleet/[id]/page.tsx:265`, `:273` |

---

## 11. Users, employees and sign-in

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| U1 | High · **Fixed** | A user's menu offers only "Send password reset" and "Remove user". Role and companies can't be changed. | A promotion means removing the person and inviting them again. | Add "Edit access". **Done:** A user's menu now has "Edit access" for role and companies. Only admins and managers can use it. Only admins can change an admin or make one, managers can't change their own access, and nobody can change their own role. Every change is in the audit log. | `users/components/user-actions.tsx:132` |
| U2 | High · **Fixed** | Sign-in has no "Forgot password?" link. | People are locked out until an admin helps. | Add the link and email a reset. **Done:** "Forgot password?" emails a reset link. It never says whether an address has an account. | `(auth)/sign-in/page.tsx` |
| U3 | High · **Fixed** | Every failed sign-in says "Invalid email or password", including a lost connection or too many attempts. If Google sign-in fails, nothing is shown. | People keep retrying the right password. | Separate messages for no connection, too many attempts, and Google errors. **Done:** Separate messages for wrong details, no connection, too many attempts, a removed account, a blocked Google window and other Google errors. | `(auth)/sign-in/page.tsx:95`, `:125` |
| U4 | Medium · **Fixed** | If the invite email fails, the message says to use "Send reset link". The menu item is called "Send password reset". The filled-in form stays open. | Pressing "Send invite" again only says the user already exists. | Close the form, show the message on the list, and match the names. **Done:** The form closes, and a message on the list says who wasn't emailed and to choose "Send password reset", the menu item's name. | `users/components/add-user-dialog.tsx:220` |
| U5 | Medium | Roles are listed without saying what each can do. | An admin must guess between General User and Manager. | One line under each, for example "Technician: inventory only". | `users/components/add-user-dialog.tsx:338` |
| U6 | Medium | Employees can't be removed or marked as left. | Former staff stay in the list, and former drivers stay in the driver picker. | Add "Mark as left". | `employees/page.tsx` |
| U7 | Medium | Adding an employee mentions "an EMP_ account" and "EPF and ETF accounts". | An internal code name with no explanation. | "Also creates an account to track their salary and advances." Confirm the purpose. | `employees/components/employee-dialog.tsx:138` |
| U8 | Medium · **Fixed** | The audit log shows long internal IDs under each user, company and transaction, and an Active/Inactive status. | The useful text is crowded out, and an "inactive" log entry means nothing to readers. | Remove IDs and status. Link the entry to its record. **Done:** IDs, the transaction column and the status are gone. The description links to the client, supplier, invoice, account, vehicle, trip record, cash memo or report while it still exists. Employees, spare parts and users have no page of their own, so those entries aren't linked. | `users/components/audit-logs-columns.tsx:82`, `:103`, `:119`, `:131` |
| U9 | Low · **Fixed** | The Companies tab is titled "Companies and suppliers." | It lists no suppliers. They have their own page. | "Companies". **Done:** The page title follows the tab: Users, Companies or Audit log. | `users/page.tsx:17` |
| U10 | Low · **Fixed** | A Google user without access sees a plain browser pop-up: "No account found. Contact admin." | It looks broken and doesn't name the address used. | Show it on the page with the email. **Done:** The message is on the page and names the address. Google always asks which account to use, so another can be tried. | `(auth)/sign-in/page.tsx:119` |

---

## 12. Settings

| ID | Severity | What the user meets | Why it hurts | Suggested fix | Where |
|---|---|---|---|---|---|
| G1 | High | Ticking or unticking "Registered for VAT" saves at once, without asking. | One stray click changes VAT on every new invoice and hides VAT reports. | Confirm, and state what will change. | `settings/components/organization-settings.tsx:59` |
| G2 | Medium · **Fixed** | Renaming a list entry says "Existing transactions keep the name they were recorded with." They don't: departments and vehicles on past transactions show the new name. | People may rename in the belief that history is safe. | "The new name also appears on past transactions." **Done:** Each list says where a new name shows: past transactions, or the accounts, suppliers or employees that use it. The delete message was reworded too. | `settings/[...setting]/components/modals/update-modal.tsx:117` |
| G3 | Medium · **Fixed** | "Lookup lists", "Cost centres", "short form" and "system-managed" are technical terms. | They don't say what the page is for. | "Lists used in forms", "Departments", "Short name", "Built in". **Done:** All four replaced, also in the error for adding a built-in account type. | `settings/page.tsx:124`, `:171` |
| G4 | Low · **Fixed** | Dialogs read "Add a account type." and "Add a employee role." | Grammar. | "Add an account type", or simply "New account type". **Done:** Dialogs read "New account type" and "New employee role". | `settings/[...setting]/components/modals/create-modal.tsx:126` |
| G5 | Low · **Fixed** | A new employee role suggests "e.g. Bank" and "BNK". | The examples belong to account types. | "e.g. Driver". Hide the short name for roles. **Done:** The example is "Mechanic", since Driver is built in and can't be added again. Roles have no short name in the form or the list. The short name's note now shows only for departments, the only place it is used. | `settings/[...setting]/components/modals/lookup-form-fields.tsx:43`, `:64` |

---

## 13. Suggested order of work

1. **Prevent wrong or lost records:** ~~X1, X2, X3, T1, T2~~ (done), ~~I1, I2~~ (done), ~~R1, R2~~ (done), ~~S1~~ (done), G1. Most are small changes in one place.
2. ~~**Use one vocabulary:**~~ (done) apply section 3 everywhere, including errors, exports and printed documents.
3. **Unblock people:** ~~U1, U2, U3, I3, S3~~ (done), F1.
4. **Shorten the long jobs:** ~~R3, R5, M2~~ (done), ~~M1, I4, I9~~ (done).
5. **Polish:** the remaining Medium and Low items.

## 14. Questions only you can answer

- Are 15 characters a tax rule for supplier invoice numbers? Other lengths now show a note but can be saved. (S1)
- ~~Was the lock on paid client invoices intentional? (I1)~~ Yes, and a manager can now open it.
- Does fuel loss affect the accounts or the driver's pay? (R11)
- Should technicians be able to remove parts? (F1)

---

## Appendix: actions that fail silently

**Fixed.** Each of these used to write the error to the browser console and show nothing on screen (X2). They now show it.

| Action | Where |
|---|---|
| Record a transaction | `components/logistics/add-transaction-dialog.tsx:59` |
| Edit or delete a transaction | `components/logistics/transaction-actions.tsx:75`, `:91` |
| Add an account | `accounts/components/add-account-dialog.tsx:72` |
| Add or edit a client | `clients/components/add-client-dialog.tsx:51`, `clients/[id]/components/edit-client-dialog.tsx:63` |
| Change a client's status | `clients/[id]/components/change-client-status-dialog.tsx:36` |
| Delete a client invoice | `clients/[id]/invoices/[invoiceId]/components/delete-invoice-dialog.tsx:46` |
| Delete a client payment | `clients/[id]/invoices/[invoiceId]/components/delete-invoice-payment-dialog.tsx:49` |
| Change a supplier's status | `suppliers/[id]/components/change-supplier-status-dialog.tsx:28` |
| Add or edit a vehicle | `fleet/components/vehicle-form-dialog.tsx:144` |
| Edit a list entry | `settings/[...setting]/components/modals/update-modal.tsx:88` |
| Delete a list entry or vehicle | `settings/[...setting]/components/modals/delete-modal.tsx:64` |
| Add or edit a company, or change its status | `users/components/company-form-dialog.tsx:115`, `users/components/company-actions.tsx:41` |
| Create a custom report, or save its filters | `reports/components/add-custom-report-dialog.tsx:92`, `reports/[id]/page.tsx:277` |
| Sign in with Google | `(auth)/sign-in/page.tsx:124` |
