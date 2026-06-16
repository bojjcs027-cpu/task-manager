# TaskFlow — Full Stack Task Manager

A production-ready Task Management Web App built with:
**Node.js + Express + MongoDB + JWT + Socket.io + Vanilla JS**

---

## 📁 Project Structure

```
task-manager/
├── app.js                  ← Express server + Socket.io + MongoDB connect
├── package.json
├── .env                    ← Environment variables (NEVER commit this)
│
├── models/
│   ├── User.js             ← Mongoose User schema (password hashed)
│   └── Task.js             ← Mongoose Task schema
│
├── routes/
│   ├── auth.js             ← POST /api/auth/register, /login, GET /me
│   └── tasks.js            ← GET/POST/PUT/DELETE /api/tasks
│
├── middleware/
│   └── auth.js             ← JWT verification middleware
│
└── public/                 ← Static frontend (served by Express)
    ├── login.html
    ├── register.html
    ├── dashboard.html
    ├── style.css
    └── script.js
```

---

## ⚙️ Setup Instructions

### Prerequisites
| Tool | Version |
|------|---------|
| Node.js | v18 or higher |
| npm | v9 or higher |
| MongoDB | Local **or** MongoDB Atlas |

---

### Step 1 — Clone / Download
```bash
# If using git
git clone <repo-url>
cd task-manager

# Or just unzip and enter the folder
cd task-manager
```

### Step 2 — Install dependencies
```bash
npm install
```
This installs: express, mongoose, jsonwebtoken, bcryptjs, socket.io, cors, dotenv.

### Step 3 — Configure environment
Edit `.env` with your values:
```env
MONGO_URI=mongodb://localhost:27017/taskmanager
JWT_SECRET=replace_this_with_a_long_random_secret
PORT=5000
```

**Using MongoDB Atlas (cloud)?**
Replace `MONGO_URI` with your Atlas connection string:
```
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/taskmanager
```

### Step 4 — Start MongoDB (local only)
```bash
# macOS / Linux
mongod --dbpath /data/db

# Windows
"C:\Program Files\MongoDB\Server\<version>\bin\mongod.exe"

# Or if installed as a service, it may already be running
```

### Step 5 — Run the server
```bash
# Production
npm start

# Development (auto-restart on file changes)
npm run dev
```

### Step 6 — Open the app
```
http://localhost:5000/login.html
```

---

## 🔌 REST API Reference

### Authentication

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | `{ username, email, password }` | Create account |
| POST | `/api/auth/login` | `{ email, password }` | Login, returns JWT |
| GET | `/api/auth/me` | — | Get current user (auth required) |

### Tasks (all require `Authorization: Bearer <token>`)

| Method | Endpoint | Query / Body | Description |
|--------|----------|------|-------------|
| GET | `/api/tasks` | `?status=&priority=&search=` | List user's tasks |
| POST | `/api/tasks` | `{ title, description, status, priority }` | Create task |
| PUT | `/api/tasks/:id` | `{ title, description, status, priority }` | Update task |
| DELETE | `/api/tasks/:id` | — | Delete task |

---

## ⚡ Features

| Feature | Details |
|---------|---------|
| JWT Authentication | 7-day tokens, stored in localStorage |
| Password Hashing | bcryptjs with 10 salt rounds |
| Real-time Sync | Socket.io — changes appear across all open tabs instantly |
| Search | Case-insensitive text match on title + description |
| Filter | By status (Pending / In Progress / Completed) and priority (Low / Medium / High) |
| Stats Row | Live counters for total / pending / in-progress / completed |
| Toast Notifications | Non-blocking feedback for every action |
| Responsive | Mobile-first; works on all screen sizes |
| Error Handling | Mongoose validation errors surfaced to UI cleanly |

---

## 📸 Expected UI

### Login Page
- Dark card centered on page with gradient orb background
- Email + Password fields
- "Sign in" button with gradient
- Link to Register page

### Register Page
- Same card style
- Username, Email, Password fields
- Validation feedback

### Dashboard
- Sticky dark topbar — logo, real-time status dot, user avatar, Logout
- 4-stat row (Total / Pending / In Progress / Completed)
- Search bar + two filter dropdowns + "+ Add Task" button
- Responsive grid of task cards
  - Left border colour = status (amber/blue/green)
  - Status + Priority badges
  - Edit ✏️ and Delete 🗑️ buttons
- Slide-up modal for create/edit

---

## 🔒 Security Notes

- Never commit your `.env` file
- Change `JWT_SECRET` to a random 64-char string in production
- Use HTTPS in production
- MongoDB Atlas includes IP whitelisting — configure it appropriately

---

## 🧩 Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| HTTP Framework | Express.js |
| Database | MongoDB via Mongoose |
| Auth | JWT + bcryptjs |
| Real-time | Socket.io |
| Frontend | HTML5 + CSS3 + Vanilla JS |
