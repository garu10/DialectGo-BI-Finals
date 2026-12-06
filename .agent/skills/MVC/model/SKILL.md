---
name: backend-mvc-model
description: Enforces the Data Access Object (DAO) pattern for database models, stripping all business logic, validation, and HTTP concerns.
triggers:
  - "create model"
  - "refactor model"
  - "database model"
---

## Objective
Enforce the creation of clean Data Access Object (DAO) / Repository pattern models for database interactions, specifically tailored for Supabase.

## Hard Constraints
- **Pure Database Interactions Only:** A model's only job is talking to the database (queries, insertions, updates, deletions).
- **NO Express Objects:** Models must never import or reference `req` or `res`.
- **NO Business Logic:** Avoid placing conditionals, streak math, third-party API calls, data sanitization loops, or JWT generation inside a model. Move these to the Service layer.
- **NO Validation Libraries:** Zod, Joi, or custom validation schemas should be placed at the controller/route level or Service layer. Models must NOT contain validation logic.
- **NO Network Clients:** Models deal with persistence, not REST APIs. Do not use Axios/Fetch in models.
- **Enforce Row Level Security (RLS):** For queries querying user-scoped data, explicitly use `getAuthClient(token)` rather than `supabaseAdmin` to enforce database-level RLS policies.
- **Decouple Auth SDK Logic:** Keep Supabase authentication API calls (`signInWithPassword`, `signUp`) strictly separated from generic entity models (e.g., create an `auth.model.js` instead of placing auth logic inside `user.model.js`).
- **NEVER Swallow Errors:** Do not catch and return empty arrays silently if an error occurs. Always use `if (error) throw error;` so the service layer or global error handler catches it.

## Summary Checklist for Clean Models
- [ ] Does the model reference `req` or `res`? (If yes, remove them immediately)
- [ ] Is it doing math, formatting validation, or business logic? (Move that to services)
- [ ] Are database errors thrown properly up to the service/error handler?
- [ ] Is every database call for a specific table centralized in its respective model file?

## References
- `templates/model.template.js`: Shows a clean DAO model.
