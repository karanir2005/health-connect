# HealthConnect Agent Instructions

## Project Shape
- This repository is split into [client/](client/) and [server/](server/) workspaces.
- The client is a React 18 + Vite app with Tailwind CSS; the server is an Express app with MongoDB, JWT auth, and Socket.io.
- Keep project context in [README.md](README.md), and link there instead of duplicating background details.

## Working Rules
- Run client commands in [client/package.json](client/package.json) and server commands in [server/package.json](server/package.json); there is no root package script.
- Prefer small, local changes in the owning layer: UI and routing in `client/`, API and persistence in `server/`.
- Match the existing auth flow: JWTs are stored in `localStorage`, sent as `x-auth-token`, and also accepted as `Authorization: Bearer` on the server.
- Preserve the protected-route pattern in [client/src/App.jsx](client/src/App.jsx) and [client/src/components/PrivateRoute.jsx](client/src/components/PrivateRoute.jsx).
- Keep Socket.io handshake auth aligned with [server/socket.js](server/socket.js); do not change the socket path or token shape unless both client and server are updated together.

## Backend Notes
- Route handlers use `express-validator` and the shared auth middleware in [server/middleware/auth.js](server/middleware/auth.js).
- The server can fall back to in-memory mock users when MongoDB is unavailable, so development may appear functional without a database.
- Environment-driven values to watch: `JWT_SECRET`, `MONGODB_URI`, `CLIENT_URL`, `COHERE_API_KEY`, and client-side `VITE_API_URL`.

## Frontend Notes
- The client bootstraps auth in [client/src/context/AuthContext.jsx](client/src/context/AuthContext.jsx); keep axios header setup and token persistence consistent.
- Route additions should follow the current pattern of wrapping protected pages with `PrivateRoute`.

## Validation
- Use the smallest relevant check for the area you changed, such as `npm run build` in `client/` or `npm run dev` / `npm start` in `server/`.
- If you add or change documentation for agents, keep it concise and linked to source files rather than copied from them.