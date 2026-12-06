---
name: backend-config-setup
description: Enforces fail-fast config, LRU-cached DB clients, structured Pino logging, app/server decoupling, Jest test setups, and secure error handling.
triggers:
  - "config setup"
  - "environment validation"
  - "db client cache"
  - "logger"
  - "startup sequence"
  - "api testing"
  - "jest setup"
  - "error handling"
---

## Objective
Generate deterministic, fail-fast configuration modules using Joi, enforce caching on database clients, implement structured logging using Pino, decouple the app from the server for testing, set up Jest+Supertest, and implement secure error handling using an AppError class.

## Hard Constraints
- Output ONLY code files unless the user explicitly asks for an explanation.
- Never use inline comments explaining basic JavaScript syntax.
- Freeze all exported config objects using `Object.freeze()`.
- Use Joi for environment validation (do not introduce Zod if Joi is used).
- Use `LRUCache` to cache user-scoped Supabase clients (TTL: 1 hour) to prevent memory leaks and CPU spikes.
- Explicitly disable session persistence for all Supabase clients (both singleton and cached) by setting `auth: { persistSession: false, autoRefreshToken: false }` to prevent server-side background timers and memory leaks.
- Use `pino` (with `pino-pretty` in dev) for structured logging; never use bare `console.log` in production-grade code (this applies to services, models, and controllers).
- Strictly decouple Express initialization (`index.js`) from network binding (`server.js`) to prevent `EADDRINUSE` errors during automated testing.
- Implement API tests using Jest and Supertest, ensuring ESM compatibility.
- Secure Express by configuring CORS with an explicit `ALLOWED_ORIGINS` environment check, and restrict `express.json()` payload limits to `100kb` to prevent DoS attacks.
- Implement a centralized `AppError` class and an error middleware that checks `isOperational`. Never leak 500 error stack traces to the frontend; log them securely with Pino instead.
- Deliver deliverables directly. Skip intros, summaries, and conversational sign-offs.

## References
Read reference templates before generating config code:
- `templates/env.template.js`: Shows Joi validation and `Object.freeze()`.
- `templates/db.template.js`: Shows LRU cache implementation for database clients.
- `templates/logger.template.js`: Shows Pino structured logger configuration with PII redaction.
- `templates/index.template.js`: Shows pure Express app configuration with CORS and JSON limit security.
- `templates/server.template.js`: Shows the professional `bootstrap()` network binding sequence.
- `templates/test.template.js`: Shows the Supertest setup for the health endpoint.
- `templates/AppError.template.js`: Shows the standard operational error class.
- `templates/error.middleware.template.js`: Shows how to safely mask errors and log stacks.
