# BLOCK16 ASP.NET Backend Restoration Plan

## Decision

BLOCK16 will keep its current frontend and restore the legacy ASP.NET application as the canonical backend. The ASP.NET application will own identity, sessions, profiles, games, assets, moderation, and economy data. Cloudflare remains the DNS, CDN, routing, and edge-security layer; it is not a competing application backend.

This document records the restoration sequence. It does not claim that the backend is already restored or that legacy services are operational.

## Audit findings

### Database and configuration

- The legacy SQL layer defines 179 logical database identifiers.
- The generated `Roblox.MssqlDatabases.Properties.Settings` class exposes 176 connection-string settings. Three enum identifiers have no matching generated setting: `RobloxAssetReviewAudit`, `RobloxPunishmentReviewAudit`, and `RobloxSurveyCounters`.
- The tracked `Website/App_Data/config/connectionStrings.config` file is empty.
- The SQL connection resolver obtains named connection strings through the generated settings class. The repository therefore does not contain a complete working database configuration.
- No SQL Server schema/migration set sufficient to recreate the legacy database estate was identified in the repository tree.
- The configuration `Provider` implementation returns default setting values and has a no-op persistence method. It is not a production configuration or secret store.

### Website and service wiring

- The legacy website targets .NET Framework 4.7.2 and uses ASP.NET MVC/Web Forms.
- The website's authentication and membership factory wiring includes placeholder implementations. The placeholder credential validator accepts all credentials and must never be used for live accounts.
- The membership factory selects stub user implementations.
- Several website endpoints/controllers are incomplete or placeholders, including games, profile, items, and game handlers.
- Real platform implementations exist in the repository (including membership/user and games domain components), but their required clients, entities, settings, and service dependencies must be wired and tested before they are exposed.

### BLOCK16 branch

- The current branch includes a separate Cloudflare Worker and D1/Supabase API paths.
- D1 username authentication is implemented under `/api/v2/auth/*`; other existing API routes have separate Supabase-related configuration. These are parallel identity/data paths and should not remain competing sources of truth after the ASP.NET backend is restored.
- The static frontend is a preview and does not itself host or execute the ASP.NET Framework application.

### Build and runtime

- The website targets .NET Framework 4.7.2 and requires a compatible Windows/IIS hosting environment. Cloudflare Workers cannot run this application directly.
- The website project contains HintPaths to external/legacy build output locations that are not tracked in this repository. These references must be reconciled against actual project dependencies.
- `Website/Roblox.Website.csproj` and `Website/packages.config` contain package-version inconsistencies that need normalization.
- SQL connection code includes a certificate-trust workaround that must be reviewed and removed in favor of correctly configured TLS validation before production.

## Restoration principles

1. Preserve authentic legacy platform implementations when their provenance and dependencies are verified.
2. Do not reactivate stubs or permissive placeholder validators.
3. Keep secrets, connection strings, signing keys, and machine keys out of Git.
4. Restore only the database domains needed for the first usable release; do not attempt to provision all 179 logical databases at once.
5. Use one canonical identity/session system. During migration, any legacy D1/Supabase account paths must be explicitly disabled, isolated, or migrated—not silently left as alternate authorities.
6. Keep game launching, asset uploads, billing, purchases, and other high-impact operations disabled until authorization, validation, abuse controls, and integration tests are in place.
7. Verify the licensing and provenance of all source and binary dependencies before redistribution.

## Phased implementation

### Phase 0 — Repository and secret hygiene

- Confirm repository visibility matches the owner's intent.
- Rotate any credential or signing material that has been committed, including values present in historical Git revisions.
- Review Git history and dependency provenance.
- Keep any history rewrite or repository visibility change as a separately reviewed administrative operation.

**Exit criteria:** no active exposed credentials; repository visibility is intentional; dependency redistribution rights are understood.

### Phase 1 — Reproducible Windows build

- Create a Windows CI build for the legacy solution and website.
- Inventory every project reference, package, HintPath, and required build artifact.
- Replace machine-specific HintPaths with repository-contained project references or reproducibly restored packages where licensing permits.
- Align `packages.config` and project package versions.
- Build without introducing runtime secrets.

**Exit criteria:** clean Windows CI build from a fresh checkout, with documented prerequisites and no machine-local dependencies.

### Phase 2 — Configuration and database foundation

- Replace the no-op settings provider only after documenting the required configuration contract.
- Introduce environment-based secret/configuration injection for staging and production.
- Define the minimal first-release database domains: accounts/users, profiles, games/places, and assets.
- Obtain or author reviewed schemas and migrations; do not infer schemas from entity names alone.
- Configure SQL Server with validated TLS and least-privilege service credentials.
- Add health checks that verify configuration and connectivity without disclosing secret values.

**Exit criteria:** staging database migrations apply cleanly; service credentials have scoped permissions; health checks pass.

### Phase 3 — Canonical identity and membership

- Reconnect the real account/user domain services and password-hash validation.
- Replace all permissive and stub authentication/membership factories.
- Establish password policy, session issuance/rotation/revocation, CSRF protection, rate limits, account recovery, and audit events.
- Migrate or explicitly retire D1/Supabase identity routes so there is one source of truth.
- Keep signup disabled until the complete account lifecycle is tested.

**Exit criteria:** registration, login, logout, session expiry, recovery, and authorization tests pass in staging.

### Phase 4 — Core platform services

- Reconnect profiles, games/places, and asset metadata in that order.
- Restore catalog and moderation dependencies before exposing uploads or public listings.
- Keep economy, billing, purchases, and currency operations disabled until transactional integrity and authorization are verified.

**Exit criteria:** core read paths work against staging data; mutations have authorization and audit coverage.

### Phase 5 — Frontend integration and release hardening

- Route the BLOCK16 frontend to the canonical ASP.NET API.
- Remove duplicate Worker/Supabase/D1 application routes after traffic is migrated.
- Retain Cloudflare for edge routing, caching, rate limiting, and protection.
- Run integration, security, browser, and deployment tests against a staging IIS environment.
- Release gradually with monitoring and rollback procedures.

**Exit criteria:** staging acceptance suite passes; operational runbooks and rollback plan exist.

## First implementation target

The first code milestone should be Phase 1: reproducible Windows build and dependency inventory. This is a prerequisite for safely changing configuration or reconnecting services. Do not start by inventing connection strings or enabling the legacy website against an unverified database.

## Explicitly not done by this plan

- No credentials, machine keys, or connection strings have been added.
- No production database has been provisioned.
- No placeholder authentication has been enabled.
- No Worker routes have been deleted.
- No legacy services have been represented as operational.
- No production deployment has been performed.
