# Inventory Addition Flow

This document explains the detailed flow of how inventory is added to the system and the corresponding database operations.

## Overview
When a user adds an item (or multiple items like gold, silver, diamond, etc.) into their inventory, the system processes the operation in a transactional manner to ensure data integrity. 

## Flow Steps

1. **User Action:**
   - The user clicks the **Add Inventory** button.
   - The user enters the details for the items they wish to add (e.g., gold weight/purity, silver weight, cash amount, etc.).
   - The user clicks **Submit/Create**.

2. **Asset Creation (Partial Rollback Phase):**
   - For each item specified by the user, the system will attempt to create a new entry in the `assets` table.
   - **Validation & Rollback:**
     - The system must ensure all assets are created successfully.
     - If *even a single asset creation fails*, the system must **roll back** any partially created assets for this operation.
     - The user is then informed about the failure and asked to retry.

3. **Inventory Entry Creation:**
   - If all assets are created successfully, the system creates a new entry in the `inventory` table. This entry records the aggregate `due_cash` and `due_metal` if applicable.
   - **Validation & Rollback:**
     - If the step to create the `inventory` entry fails, the system must **roll back** (delete) all the assets that were just created in Step 2.

4. **Association (Linking Assets to Inventory):**
   - After successfully creating both the assets and the inventory entry, the system creates link entries in the `inventory_assets` table.
   - For each asset created, a row is inserted containing the `inventory_id` and the `asset_id`.

## Future Operations
- **Inventory Transactions:** Any changes or transactions affecting this inventory will be recorded in the `inventory_transaction` table, linked by `inventory_id`.
- **Inventory Payments:** Payments related to an inventory transaction will be recorded in the `inventory_payments` table, which ties a `payment_id` to a `transaction_id` and the associated `asset_id`.

## Database Tables Involved
- `inventory` (id, due_cash, due_metal, sync_status, created_at, updated_at, last_synced_at, local_id)
- `assets` (existing table used to store the actual items)
- `inventory_assets` (id, inventory_id, asset_id, created_at, updated_at)
- `inventory_transaction` (transaction_id [Auto-Increment], inventory_id, created_at, updated_at)
- `inventory_payments` (payment_id [Auto-Increment], transaction_id, asset_id, created_at, updated_at)
