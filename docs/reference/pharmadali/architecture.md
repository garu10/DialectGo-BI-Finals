# PharmaDali BI — Architecture Overview

PharmaDali BI is built with **Laravel 12**, **Inertia.js v2**, **Vue 3 (TypeScript)**, **Tailwind CSS**, and **MySQL**.

---

## Backend Layering (`app/`)

The backend follows a clean separation of concerns:

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Enums** | `app/Enums/` | Backed PHP enums (`MedicineCategory`, `StockAdjustmentType`, `CustomerDiscountType`, `PaymentMethod`). |
| **Traits** | `app/Traits/` | Reusable helpers (`HasEnumValues`, `NormalizesRequestInputs`, `FormatsMedicinePayload`, `FormatsTransactionPayload`). |
| **Models** | `app/Models/` | Pure Eloquent definitions (`User`, `Medicine`, `MedicineBatch`, `Transaction`, `TransactionItem`) — `$fillable`, `casts()`, and relationships only. |
| **Requests** | `app/Http/Requests/` | Input normalization and validation (`LoginRequest`, `MedicineRequest`, `MedicineBatchRequest`, `AdjustStockRequest`, `CheckoutRequest`). |
| **Services** | `app/Services/` | All business logic and database transactions (`AuthService`, `BatchStockService`, `InventoryService`, `PosService`, `TransactionService`). |
| **Controllers** | `app/Http/Controllers/` | Thin HTTP adapters delegating to FormRequests and Services (`AuthenticatedSessionController`, `PosController`, `InventoryController`, `TransactionController`). |

---

## Core Domain Flows

### 1. Admin Authentication (`ADM-****-*`)
- Admins sign in using `admin_id` matching `/^ADM-[A-Z0-9]{4}-[A-Z0-9]$/` (trimmed and uppercased automatically).
- `LoginRequest` handles validation; `AuthService` handles rate limiting (5 attempts), session authentication, and logout.
- Successful login redirects to `/pos`.

### 2. Multi-Batch Inventory & FEFO Stock Deduction
- Each `Medicine` has many `MedicineBatch` records (`batch_number`, `quantity`, `expiry_date`, `received_at`), ordered by earliest `expiry_date` first.
- `BatchStockService::syncMedicineFromBatches()` keeps each medicine's aggregate `stock` and nearest active `expiry_date` synchronized after every batch change.
- `BatchStockService::deductFefo()` deducts quantities using **FEFO (First-Expired, First-Out)** inside a locked database transaction during POS checkout or FEFO stock-out adjustments.

### 3. Normalized POS Transactions & Line Items
- Every POS checkout creates a `Transaction` record (`transactions`) with daily sequential reference numbers (`PD-YYYYMMDD-001`), cashier snapshots, customer discount type (`regular` / `senior_pwd`), payment method (`cash` / `gcash` / `card`), and VAT/discount/tendered totals.
- Purchased line items are persisted in a separate `transaction_items` table with price, SKU, category, and Rx/OTC snapshots so historical sales & BI reporting remain intact even if medicines are edited or deleted later.

---

## Key Routes (`routes/web.php` & `routes/auth.php`)

| Method | URI | Name | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | `home` | Login screen (redirects authenticated admins to `/pos`) |
| `POST` | `/login` | `login` | Authenticate with `admin_id` and `password` |
| `POST` | `/logout` | `logout` | End authenticated session |
| `GET` | `/pos` | `pos` | Point of Sale workspace |
| `POST` | `/pos/checkout` | `pos.checkout` | Deduct sold item quantities via FEFO and persist transaction + line items |
| `GET` | `/transactions` | `transactions.index` | Recorded POS transactions table with KPI summary, filters, expandable line items, and receipt viewer |
| `GET` | `/inventory` | `inventory.index` | Inventory table with expandable batch rows |
| `POST` | `/inventory` | `inventory.store` | Create medicine and initial stock batch |
| `PUT` | `/inventory/{medicine}` | `inventory.update` | Update medicine details |
| `PATCH` | `/inventory/{medicine}/stock` | `inventory.stock` | Stock In (new/existing batch) or Stock Out (FEFO/specific batch) |
| `POST` | `/inventory/{medicine}/batches` | `inventory.batches.store` | Add a new expiry batch to a medicine |
| `PATCH` | `/inventory/{medicine}/batches/{batch}` | `inventory.batches.update` | Edit an existing batch |
| `DELETE` | `/inventory/{medicine}/batches/{batch}` | `inventory.batches.destroy` | Remove a batch |
| `DELETE` | `/inventory/{medicine}` | `inventory.destroy` | Delete a medicine and cascade its batches |

---

## Frontend Structure (`resources/js/`)

- `pages/` — Inertia pages (`auth/Login.vue`, `Pos.vue`, `Inventory.vue`, `Transactions.vue`)
- `components/auth/` — Modular login inputs, alerts, and `LogoutConfirmModal.vue`
- `components/pos/` — `PosTopBar.vue`, `PosCatalogPanel.vue`, `PosOrderPanel.vue`, `PosReceiptModal.vue`
- `components/inventory/` — `MedicineFormModal.vue`, `StockAdjustModal.vue`, `BatchFormModal.vue`, `DeleteMedicineModal.vue`, `DeleteBatchModal.vue`
- `components/common/` — Shared UI components (`SuccessModal.vue`, `CustomDropdown.vue`)
- `composables/` — `useLoginForm.ts`, `usePosCart.ts`
- `lib/validation/` — Composable client-side validation rules (`rules.ts`, `auth.ts`)
- `types/` — Shared Inertia & domain TypeScript interfaces (`index.ts`, `pos.ts`)
