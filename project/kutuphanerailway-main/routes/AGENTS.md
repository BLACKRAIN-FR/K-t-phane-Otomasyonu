# Routes Module - AGENTS

**Purpose**: API route handlers for library management system  
**Pattern**: Express Router per domain

## STRUCTURE

```
routes/
├── auth.js           # Admin auth (249 lines)
├── uye-auth.js       # Member auth (500 lines)
├── odunc.js          # Borrow/return (472 lines)
├── uyeler.js         # Members (205 lines)
├── kitaplar.js       # Books (116 lines)
├── kategoriler.js    # Categories (121 lines)
└── istatistikler.js  # Stats (55 lines)
```

## ROUTE PATTERNS

### Standard CRUD Endpoints
Most routes follow REST conventions:

```javascript
// List all
router.get('/', async (req, res) => {...});

// Get one
router.get('/:id', async (req, res) => {...});

// Create
router.post('/', async (req, res) => {...});

// Update
router.put('/:id', async (req, res) => {...});

// Delete
router.delete('/:id', async (req, res) => {...});
```

### Auth Middleware Pattern

Routes requiring authentication use token validation:

```javascript
// auth.js exports verifyToken
const { verifyToken } = require('./auth');

// Apply to specific routes
router.post('/protected', verifyToken, async (req, res) => {
    // req.user contains decoded token data
});
```

## SPECIALIZED ROUTES

### `odunc.js` - Most Complex
- Borrow book: `POST /` 
- Return book: `PUT /:id/iade`
- Extend loan: `PUT /:id/uzat`
- Calculate penalties for overdue
- Handle concurrent borrowing limits

### `uye-auth.js` - Member Portal
- Registration with validation
- Login with bcrypt (if used) or SHA256
- Token generation for member sessions
- Profile management endpoints

### `auth.js` - Admin Auth
- Simple SHA256 password hashing
- In-memory token Map (activeTokens)
- Token expiration: 24 hours
- Logout clears token from Map

## DATABASE QUERIES

All routes use consistent MySQL2 patterns:

```javascript
// SELECT with params
const [rows] = await db.query(
    'SELECT * FROM kitaplar WHERE kategori_id = ? AND durum = ?',
    [kategoriId, 'müsait']
);

// INSERT with destructuring
const [result] = await db.query(
    'INSERT INTO uyeler (ad, soyad, email) VALUES (?, ?, ?)',
    [ad, soyad, email]
);
// result.insertId contains new ID

// UPDATE/DELETE
await db.query('UPDATE kitaplar SET durum = ? WHERE id = ?', ['odunc', kitapId]);
```

## ERROR HANDLING

Standard try/catch wrapper:

```javascript
try {
    // DB operations
} catch (error) {
    console.error('Route error:', error);
    res.status(500).json({
        success: false,
        message: 'İşlem sırasında hata oluştu'
    });
}
```

## ANTI-PATTERNS (Avoid)

- ❌ **Never use string concatenation** for SQL queries
- ❌ **Never send raw SQL errors** to client (security leak)
- ❌ **Never commit** connection manually (pool handles it)
- ❌ **Don't forget** `await` on db.query() calls

## EXCEL EXPORT

`kitaplar.js` and `odunc.js` support XLSX export via `xlsx` library:

```javascript
const XLSX = require('xlsx');
// Convert data to worksheet, send as Buffer
```
