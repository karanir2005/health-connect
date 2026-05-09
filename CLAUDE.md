# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

HealthConnect is a full-stack healthcare platform (built for DeltaHacks11) that reduces wait times by enabling real-time doctor-patient chat, appointment booking, and AI-powered medical guidance. It uses a separate `client/` (React + Vite) and `server/` (Express + MongoDB) layout — each with its own `package.json`.

## Commands

### Client (runs on port 5173)
```bash
cd client
npm install
npm run dev      # Vite dev server
npm run build    # Production build
```

### Server (runs on port 5000)
```bash
cd server
npm install
npm run dev      # nodemon auto-reload
npm start        # Production
```

### Environment
The server requires `server/.env`:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/healthconnect
JWT_SECRET=your_jwt_secret_key_change_this_in_production
CLIENT_URL=http://localhost:5173
```

The client reads `VITE_API_URL` (defaults to `http://localhost:5000` if unset).

## Architecture

### Data Flow
```
React (client/) ──HTTP REST──► Express (server/)
                                    └─ MongoDB (Mongoose)
React (client/) ──Socket.IO──► server/socket.js
                                    └─ Message persistence in MongoDB
```

### Authentication
- JWT tokens stored in localStorage; sent via `x-auth-token` or `Authorization: Bearer` header
- `server/middleware/` validates tokens on protected routes
- Two roles: `patient` and `doctor` — role-based access is enforced at the route level
- `client/src/context/AuthContext.jsx` holds global auth state and the Axios wrapper

### Real-time Chat (Socket.IO)
- Each appointment gets its own Socket.IO room: `appointment_{appointmentId}`
- Messages are persisted to MongoDB (`Message` model) on every `send_message` event
- `server/socket.js` owns room lifecycle and broadcasting

### AI Medical Assistant
- Uses Cohere AI (`cohere-ai` SDK) via `POST /api/chat/assistant`
- Falls back to mock responses when Cohere is unavailable
- Patients only; doctors use appointment-specific chat

### Database Fallback
The server includes an in-memory mock database that activates when MongoDB is unreachable, so the app runs without a local Mongo instance.

## Key Files

| Path | Purpose |
|---|---|
| [server/server.js](server/server.js) | Entry point — HTTP server + Socket.IO init |
| [server/app.js](server/app.js) | Express app + route registration |
| [server/socket.js](server/socket.js) | All Socket.IO event handlers |
| [server/routes/auth.js](server/routes/auth.js) | Auth, doctor listing, availability CRUD |
| [server/routes/appointments.js](server/routes/appointments.js) | Appointment booking and status management |
| [server/routes/chat.js](server/routes/chat.js) | Cohere AI assistant + appointment chat |
| [server/routes/messages.js](server/routes/messages.js) | Fetch persisted messages |
| [server/models/](server/models/) | Mongoose schemas: User, Appointment, Message |
| [client/src/App.jsx](client/src/App.jsx) | React Router — all route definitions |
| [client/src/context/AuthContext.jsx](client/src/context/AuthContext.jsx) | Auth state + Axios helper used across the app |
| [client/src/pages/](client/src/pages/) | One file per route (Dashboard, Chat, MedicalAssistant, etc.) |
| [server/utils/dateUtils.js](server/utils/dateUtils.js) | `isTimeSlotPassed()` — shared slot expiry logic |

## Appointment Status Values

`scheduled` → `completed` | `cancelled_by_doctor` | `cancelled_by_patient` | `no_show`

Doctor availability is stored as a nested array on the `User` document and cleaned up when slots expire.
