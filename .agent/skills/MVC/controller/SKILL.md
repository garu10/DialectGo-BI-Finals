---
name: backend-mvc-controller
description: Enforces thin, request-handling controllers using traditional try/catch and AppError.
triggers:
  - "create controller"
  - "controller setup"
  - "refactor controller"
---

## Objective
Enforce the creation of "thin" controllers that are strictly responsible for request extraction, delegation to services, and response formatting, without containing business logic or manual try-catch boilerplate.

## Hard Constraints
- Controllers must NEVER contain direct database queries (e.g., `supabase.from()`). Always delegate to a Service.
- Controllers must NEVER contain complex business logic (loops, heavy processing).
- Always use traditional `try/catch` blocks inside controllers. Catch the error and pass it to `next(err)`.
- Use `AppError` for all operational errors (e.g., missing parameters) and throw them so they hit the `catch` block.
- Use the `http-status-codes` library for all response status codes (e.g., `StatusCodes.OK`, `StatusCodes.CREATED`).
- Validate request data using Joi or schema validators before delegation.
- Group domain routes logically (e.g., separate `auth.routes.js` from `user.route.js`) and avoid excessive standalone route files for minor sub-resources by merging them into parent domain routes (e.g., merging activity routes into user routes).

## References
- `templates/controller.template.js`: Shows a clean, enterprise-grade controller.
