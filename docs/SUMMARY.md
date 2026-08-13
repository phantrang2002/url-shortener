# Documentation Summary

URL Shortener — Fastify API that creates Base62 short links from Snowflake IDs, redirects with multi-layer caching (L1 LRU + Redis + MySQL), and counts clicks asynchronously.

**Stack:** Node.js ≥20 (ESM), Fastify 5, MySQL 8, Redis 7, Zod, OpenAPI/Swagger UI.

## Agent Context Guide

Before planning or implementing, read this `docs/SUMMARY.md` file first. Load only the detail docs relevant to the current task, and prioritize `Code Standard` docs for implementation conventions. If docs conflict with code or user intent, use the available question tool before making broad changes.

## Architecture

System design, component interactions, data flows, deployment, and external integrations.

| File | Description |
| ---- | ----------- |
| [architecture/id-generation.md](architecture/id-generation.md) | Snowflake layout, Base62 encoding, multi-worker uniqueness |
| [architecture/caching-and-consistency.md](architecture/caching-and-consistency.md) | L1/Redis/MySQL layers, write-through, singleflight, clicks |
| [architecture/request-flows.md](architecture/request-flows.md) | Create, redirect, metadata, soft-delete, health flows |
| [architecture/infrastructure.md](architecture/infrastructure.md) | Compose, schema, process lifecycle |

## Codebase

Directory structure, entry points, API patterns, and key modules.

| File | Description |
| ---- | ----------- |
| [codebase/directory-structure.md](codebase/directory-structure.md) | Repo layout under `src/`, `test/`, `scripts/` |
| [codebase/modules-and-entrypoints.md](codebase/modules-and-entrypoints.md) | Module responsibilities and test coverage map |
| [codebase/api-surface.md](codebase/api-surface.md) | HTTP endpoints, errors, reserved paths |

## Code Standard

Conventions, naming rules, tech stack versions, and development workflows.

| File | Description |
| ---- | ----------- |
| [code-standard/conventions.md](code-standard/conventions.md) | ESM, naming, validation, cache/DB patterns |
| [code-standard/environment-and-tooling.md](code-standard/environment-and-tooling.md) | Scripts, env vars, local setup |

## Project PDR

Product goals, use cases, business rules, and constraints.

| File | Description |
| ---- | ----------- |
| [project-pdr/product-goals.md](project-pdr/product-goals.md) | Goals and explicit non-goals |
| [project-pdr/use-cases.md](project-pdr/use-cases.md) | Create, redirect, metadata, delete, expiry |
| [project-pdr/business-rules.md](project-pdr/business-rules.md) | URL safety, soft-delete, consistency rules |
