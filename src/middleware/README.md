# Offline-First Middleware

This middleware provides an offline-first data management system for the Byapar jewellery business app. All data is stored locally in Turso embedded replicas and synced to the cloud when online.

## Architecture

```
middleware/
├── types/              # TypeScript type definitions
├── database/           # Database schema and migrations
├── repositories/       # Data access layer (Dashboard, Customers, Bills, etc.)
└── index.ts            # Main entry point
```

## Features

- **Offline-First**: All operations work offline, data is synced when online
- **Turso Embedded Replicas**: Local SQLite with automatic cloud sync
- **Type-Safe**: Full TypeScript support
- **Repository Pattern**: Clean separation of data access logic
- **Comprehensive Schema**: Bills, Customers, Inventory, Payments, Transactions

## Database Schema

### Core Tables

- **customers** - Customer and wholesaler information
- **branches** - Business branches
- **inventory** - Stock management (gold, silver, cash, other)
- **bills** - Invoices/bills with line items
- **payments** - Payment records
- **transactions** - All financial transactions
- **gold_rates** - Daily precious metal rates
- **settings** - Business settings

### Sync Tables

- **sync_queue** - Queued items for cloud sync

## Usage

### Dashboard Data

```typescript
import { DashboardRepository } from '@/middleware';

// Get dashboard summary
const summary = await DashboardRepository.getSummary();
```

### Direct Database Access

```typescript
import { databaseService } from '@/services/databaseService';

// Execute queries
await databaseService.execute('INSERT INTO customers...', [params]);

// Query data
const results = await databaseService.query('SELECT * FROM customers');

// Sync with cloud
await databaseService.sync();
```

## Data Flow

1. **Local Operations**: All CRUD operations happen on local Turso replica
2. **Automatic Sync**: Changes sync to remote Turso database when online
3. **Conflict Resolution**: Last-write-wins (future: custom conflict resolution)

## Future Enhancements

- [ ] Custom conflict resolution strategies
- [ ] Real-time sync with webhooks
- [ ] Incremental sync optimization
- [ ] Data encryption at rest
- [ ] Multi-branch synchronization
- [ ] Offline bill generation with PDF export
