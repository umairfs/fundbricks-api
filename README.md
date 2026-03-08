# FundBricks API

A RESTful API for a fractional property investment platform built with Node.js, Express, and MongoDB.

## Overview

FundBricks allows investors to purchase shares in commercial and residential real estate properties. The platform manages user accounts, property listings, and investment transactions.

## Tech Stack

- **Runtime:** Node.js 18+
- **Framework:** Express.js 4.x
- **Database:** MongoDB with Mongoose 7.x
- **Authentication:** JWT (jsonwebtoken + bcrypt)

## Getting Started

### Prerequisites

- Node.js 18 or higher
- MongoDB running locally (default: `mongodb://localhost:27017/fundbricks`)

### Installation

```bash
npm install
```

### Configuration

Copy the example environment file and adjust as needed:

```bash
cp .env.example .env
```

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `MONGO_URI` | `mongodb://localhost:27017/fundbricks` | MongoDB connection string |
| `JWT_SECRET` | — | Secret key for JWT signing |
| `PORT` | `3000` | Server port |

### Seed the Database

```bash
npm run seed
```

This creates sample users, properties, and investments.

### Test Accounts

| Email | Password | Role |
|-------|----------|------|
| `admin@fundbricks.com` | `Admin123!@#` | admin |
| `alice@example.com` | `Alice123!@#` | investor |
| `bob@example.com` | `Bob12345!@#` | investor |
| `charlie@example.com` | `Charlie123!` | investor |

### Run the Server

```bash
# Production
npm start

# Development (with hot reload)
npm run dev
```

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | Register a new user | No |
| POST | `/api/auth/login` | Login and get JWT | No |
| GET | `/api/auth/me` | Get current user profile | Yes |

### Properties

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/properties` | List properties (with filters) | No |
| GET | `/api/properties/:id` | Get property details | No |
| POST | `/api/properties` | Create a property | Admin |
| PUT | `/api/properties/:id` | Update a property | Admin |
| POST | `/api/properties/bulk-import` | Bulk import properties | Admin |
| DELETE | `/api/properties/:id` | Delete a property | Admin |

**Query parameters for GET /api/properties:**
- `status` - Filter by status (draft, active, funded, closed)
- `city` - Filter by city (case-insensitive)
- `minPrice` / `maxPrice` - Filter by price per share
- `page` / `limit` - Pagination (default: page 1, limit 20)

### Investments

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/investments/invest` | Purchase shares | Yes |
| GET | `/api/investments` | List your investments | Yes |
| GET | `/api/investments/portfolio` | Portfolio with property details | Yes |
| POST | `/api/investments/:id/cancel` | Cancel an investment | Yes |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |

## Authentication

Include the JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

## Example Usage

```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Test User", "email": "test@example.com", "password": "Test1234!"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "alice@example.com", "password": "Alice123!@#"}'

# List properties
curl http://localhost:3000/api/properties

# Invest (replace TOKEN)
curl -X POST http://localhost:3000/api/investments/invest \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"propertyId": "PROPERTY_ID", "shares": 10}'

# View portfolio
curl http://localhost:3000/api/investments/portfolio \
  -H "Authorization: Bearer TOKEN"
```

## Project Structure

```
fundbricks-api/
  server.js              # Entry point, middleware setup
  config/db.js           # MongoDB connection
  models/
    User.js              # User schema
    Property.js          # Property schema
    Investment.js        # Investment schema
  routes/
    auth.js              # Auth endpoints
    properties.js        # Property CRUD
    investments.js        # Investment operations
  middleware/
    auth.js              # JWT verification
    errorHandler.js      # Global error handler
  utils/
    calculations.js      # Financial calculation helpers
  seed.js                # Database seed script
```

## Data Model

- **Users** have a role (investor/admin) and KYC status
- **Properties** have a fixed number of `totalShares` with `availableShares` tracking remaining inventory
- **Investments** link a user to a property with a share count. The sum of all active investment shares for a property should not exceed `totalShares`
