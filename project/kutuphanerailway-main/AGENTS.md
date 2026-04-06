# Kütüphane Yönetim Sistemi - AGENTS

**Stack**: Node.js + Express + MySQL2 + EJS  
**Entry**: `server.js`  
**Port**: 3000 (default)

## STRUCTURE

```
.
├── server.js           # App entry, route mounting
├── db.js               # MySQL connection pool
├── script.js           # Frontend JS (2,374 lines)
├── routes/             # API endpoints
│   ├── auth.js         # Admin authentication
│   ├── uye-auth.js     # Member authentication
│   ├── kitaplar.js     # Books CRUD
│   ├── uyeler.js       # Members CRUD
│   ├── odunc.js        # Borrow/return operations
│   ├── kategoriler.js  # Categories
│   └── istatistikler.js # Statistics
└── views/              # EJS templates
    ├── pages/          # Full pages (index, login, portal)
    └── partials/       # Reusable components
```

## ROUTE MOUNTING

| Path | Route File | Purpose |
|------|-----------|---------|
| `/api/kitaplar` | `routes/kitaplar.js` | Books management |
| `/api/uyeler` | `routes/uyeler.js` | Members management |
| `/api/odunc` | `routes/odunc.js` | Borrow/return ops |
| `/api/auth` | `routes/auth.js` | Admin login/logout |
| `/api/uye` | `routes/uye-auth.js` | Member login/register |
| `/api/kategoriler` | `routes/kategoriler.js` | Categories |
| `/api/istatistikler` | `routes/istatistikler.js` | Dashboard stats |

## KEY PATTERNS

### Database Access
All routes use `db.js` MySQL2 pool:
```javascript
const db = require('../db');
const [rows] = await db.query('SELECT * FROM table WHERE id = ?', [id]);
```

### Auth Pattern
- Admin auth: `routes/auth.js` - Session-based with token Map
- Member auth: `routes/uye-auth.js` - JWT-like tokens
- Protected routes check token in `Authorization` header

### Response Format
Standard JSON structure:
```javascript
{ success: true/false, message: "...", data: {...} }
```

## COMMANDS

```bash
# Development
npm run dev          # or: node server.js

# Production
npm start            # Uses PORT env var (default 3000)
```

## ENVIRONMENT VARIABLES

```bash
# Database (Railway or local)
MYSQL_URL            # Railway connection string
DB_HOST, DB_USER, DB_PASSWORD, DB_NAME  # Local dev

# App
PORT                 # Server port (default: 3000)
NODE_ENV             # environment flag
```

## DEPLOYMENT NOTES

- **Railway.app** native: Supports `MYSQL_URL` auto-detection
- Database: MySQL 8.0+ required
- Pool config adjusts automatically for Railway vs local

## CONVENTIONS

- Turkish naming: Routes/files use Turkish (`kitaplar`, `uyeler`, `odunc`)
- Kebab-case filenames: `uye-auth.js`, `kategoriler.js`
- SQL: Parameterized queries only (security)
- Async/await for all DB operations
- Frontend/backend mixed: `script.js` serves browser code
