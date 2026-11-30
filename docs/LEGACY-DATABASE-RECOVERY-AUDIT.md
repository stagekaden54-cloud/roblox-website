# BLOCK16 Legacy Database Recovery Audit

**Audit date:** 2026-11-29  
**Purpose:** Determine which database structures can actually be recovered before provisioning or changing the canonical ASP.NET backend.

## Executive summary

The original ASP.NET source contains extensive SQL Server data-access infrastructure and a large database inventory, but the checked-in source does **not** contain a complete database schema/migration package.

The audit found:

- The legacy `RobloxDatabase` enum contains **180 values**: the generic `Roblox` entry plus 179 named domain databases.
- The generated SQL Server settings class contains **177 connection-string settings**: the generic entry plus 176 domain-specific entries. Three domain databases have no matching generated setting: `RobloxAssetReviewAudit`, `RobloxPunishmentReviewAudit`, and `RobloxSurveyCounters`.
- `Website/App_Data/config/connectionStrings.config` is present but **0 bytes** on the legacy `2016` branch.
- No checked-in `.sql`, `.dacpac`, `.bak`, `.mdf`, `.ldf`, `.edmx`, `.dbml`, or `.sqlproj` artifacts were found in the recursive trees of either `roblox-website@2016` or `roblox-master-2016@main`.
- A separate repository, `roblox-webserver`, contains 109 PostgreSQL migration scripts and a small SQL Server configuration database image. That project is a separate .NET 8 / PostgreSQL implementation, not the schema package for the legacy ASP.NET SQL Server database estate.

**Conclusion:** Keep ASP.NET as BLOCK16's intended canonical backend, but do not try to provision the 179 domain databases from the enum alone. The first recoverable candidate is the limited configuration-service database image; the main application schemas still need to be found or reconstructed from verified original database artifacts and data-access dependencies.

## 1. Scope and source revisions

This is a static GitHub source/tree audit. No database server was contacted, no database image was attached, no migration was executed, and no credentials or connection-string values were copied into this report.

| Repository / ref | Commit inspected | Scope |
|---|---|---|
| `stagekaden54-cloud/roblox-website@2016` | `10e1f78aa45b1ccac2bc9bea36e5ceadb71e133e` | Legacy ASP.NET website and assemblies |
| `stagekaden54-cloud/roblox-master-2016@main` | `c519f47028643837f0d71a44a5b1f3dee1e72059` | Legacy client/source repository |
| `stagekaden54-cloud/roblox-webserver@main` | `b254fbe9549fd3e6f88838d79239d137fdd319a7` | Separate webserver implementation and database assets |

The BLOCK16 configuration-restoration PR (#31) was merged into `block16-rebrand`; its workflow run `46351377751` completed successfully. That proves the recorded build workflow succeeded for that commit. It does not prove that a database is provisioned or that the website can connect to one.

## 2. Original ASP.NET database inventory

### 2.1 Logical database catalogue

Primary source:

`Assemblies/Mssql/Roblox.MssqlDatabases/Roblox.MssqlDatabases/RobloxDatabase.cs`

The enum contains 180 values. Excluding the generic `Roblox` entry, it identifies 179 named databases covering domains such as:

- Accounts, account security, passwords, authentication, users, user settings, and audit records.
- Assets, asset versions, files, thumbnails, content, and asset review.
- Avatars, badges, collectibles, favorites, and user-owned assets.
- Games, game services, universes, game passes, persistence, presence, and recently visited games.
- Economy, currency, Robux holds, billing, trades, collectibles, and transaction history.
- Friends, groups, chat, messages, feeds, notifications, moderation, and reporting.
- Configuration, deployment, localization, metrics, analytics, and infrastructure.

The list is a logical database catalogue. It does **not** prove that all databases are available, contain schemas in this repository, or need to be provisioned for BLOCK16's first release.

### 2.2 Connection-string setting coverage

Primary source:

`Assemblies/Mssql/Roblox.MssqlDatabases/Roblox.MssqlDatabases.Properties/Settings.cs`

The generated settings class has 177 members marked as connection-string settings. Three named enum values have no corresponding setting:

- `RobloxAssetReviewAudit`
- `RobloxPunishmentReviewAudit`
- `RobloxSurveyCounters`

This reconciles the earlier restoration-plan count: when the generic `Roblox` entry is excluded, the source has 179 named database values and 176 matching named connection-string settings.

The tracked `Website/App_Data/config/connectionStrings.config` file is empty. The generated settings definitions therefore do not amount to a deployable database configuration. No live connection string should be inferred from the generated property names.

### 2.3 Schema and data-access artifacts

The recursive `roblox-website@2016` tree contains no files with the schema/export extensions listed in the executive summary. The same scan of `roblox-master-2016@main` found no such artifacts.

Relevant legacy code does exist:

- `Assemblies/Mssql/Roblox.Mssql/Roblox.Mssql/Database.cs` implements SQL Server access using `Microsoft.Data.SqlClient`.
- `Assemblies/Entities/Roblox.EntityFrameworkCore/Implementation/RobloxDbContext.cs` is a generic Entity Framework Core context. It exposes a generic `DbSet<TEntity>` and chooses SQL Server, SQLite, or MySQL providers based on the configured database type.
- The generic context is not a complete set of per-domain entity mappings or migrations for the 179 named databases.
- The SQL Server Entity Framework path appends `TrustServerCertificate=True`. This is an existing certificate-validation workaround that must be resolved before any production connection is considered.

**Assessment:** The original repositories preserve database identifiers, connection-setting contracts, and data-access code, but not enough schema material to recreate the full SQL Server estate safely.

## 3. Recoverable SQL Server configuration database

A separate SQL Server database image was found in `roblox-webserver@main`:

- `Extras/Relays/Roblox.Configuration/ConfigurationDatabase.mdf` — 8 MiB
- `Extras/Relays/Roblox.Configuration/ConfigurationDatabase_log.ldf` — 8 MiB

The adjacent project targets .NET Framework 4.8 and includes a LINQ-to-SQL `ConfigurationDataClassesDataContext`. That context maps four tables:

- `dbo.PopulatedGroups`
- `dbo.Settings`
- `dbo.ConnectionStrings`
- `dbo.EndpointAddresses`

The project references `System.Data.Linq` and uses the SQL Server client provider. These assets appear to support the legacy-style configuration relay/provider, not the entire platform database catalogue.

**Recovery status: partial.** The binary files and four table mappings are present, but this audit did not attach or validate the MDF. Treat it as a configuration-service candidate only. It is not evidence that the user, games, assets, economy, or moderation databases have been recovered. Any inspection should use a separate copy in an isolated SQL Server environment, never a live deployment file.

## 4. Separate PostgreSQL schema in roblox-webserver

The `roblox-webserver` repository describes a self-hosted 2016/2017-style webserver. Its setup documentation calls for PostgreSQL, and its projects target .NET 8 with Npgsql / Entity Framework Core PostgreSQL packages.

### 4.1 Migration inventory

The repository contains **109** SQL files under `Database/Sql/`. The scripts cover a substantial alternative schema, including:

- Users, profile settings, account verification, membership status, and balances.
- Assets, asset ownership, sales, favorites, votes, and thumbnails.
- Avatar body colors, worn assets, outfits, and render caches.
- Universes, places, access settings, game presence, cached games, and private servers.
- Authentication tickets and persisted sessions.
- Developer products, game passes, and datastore entries.
- Friends, friend requests, blocked users, private messages, chat, trades, feeds, notifications, and parties.

The SQL is PostgreSQL-specific. Examples include `JSONB`, `TIMESTAMPTZ`, `BIGSERIAL`, `INET`, PostgreSQL arrays, and PL/pgSQL functions. These scripts are not directly executable against SQL Server and should not be treated as recovered legacy ASP.NET schemas.

There are 99 distinct numeric filename prefixes across the 109 scripts. Eight prefixes are shared by multiple scripts: `0009`, `0010`, `0011`, `0017`, `0032`, `0040`, `0050`, and `0051`. Prefixes absent from the 0001–0111 range are `0043`, `0052`, `0058`, `0059`, and `0082`–`0089`. The Control Panel sorts the full filenames alphabetically, so the complete filename—not just the numeric prefix—is the effective order.

### 4.2 Migration runner and safety findings

The Control Panel's `DatabaseUtilities.cs` uses Npgsql and a `public.schemaversions` table to record executed script names. It sorts the selected directory's SQL files and runs pending scripts in that order.

Before using this runner, address these risks:

1. `GetExecutedMigrations` catches lookup errors and returns an empty set. A failure reading the migration history can therefore make previously applied scripts appear pending.
2. Migration SQL statements are executed sequentially without a per-migration transaction in the inspected runner. A failure partway through a script can leave partial changes.
3. `MarkMigrationAsExecuted` catches and logs its own errors without propagating them to the caller. A schema change may succeed while its history record fails.
4. `Database/Sql/0101_CreateDatastoreTables.sql` explicitly drops `datastore_entries` and `datastores` before creating its replacement table. It must not be run against data that needs to be retained without a separately reviewed migration/backup plan.
5. The Control Panel includes a database-wipe routine that drops public tables (except the migration-history table) and clears the migration history. Its UI displays a permanent-deletion warning. Do not use this operation on any shared or production database.

The website's `AppDbContext` is an empty EF Core context, while the API context only declares a setup table. The SQL scripts and repository-specific repositories are therefore the meaningful schema references for this separate PostgreSQL implementation.

**Assessment:** The 109 PostgreSQL scripts are potentially useful as a reference for feature/data concepts, but they are not a drop-in database for the canonical legacy ASP.NET backend. They should remain isolated unless a deliberate, tested data-model migration is designed.

## 5. Recovery matrix

| Candidate | What exists | Recovery assessment | Recommended use |
|---|---|---|---|
| Legacy SQL Server platform databases | 180 enum values, 177 connection-string settings, SQL Server data-access code | **Not schema-recoverable from the inspected trees** | Continue searching for authorized original backups, schema exports, database projects, or deployment artifacts |
| Configuration relay database | MDF/LDF plus four LINQ-to-SQL table mappings | **Partially recoverable; binary not validated** | Inspect a copy in isolated SQL Server tooling |
| PostgreSQL webserver schema | 109 migration scripts and repository-specific services | **Recoverable only for that separate stack, subject to migration-runner review** | Use as a reference, not as the canonical ASP.NET database |
| Legacy master/client repository | Client and SQL Server access infrastructure, no schema exports found | **No database schema recovered** | Trace client/API expectations after server data dependencies are mapped |

## 6. Recommended next phase

Do not create a replacement schema yet. The next work should be a **legacy data-access dependency map** for the smallest useful BLOCK16 vertical:

1. Trace the actual DALs, factories, stored-procedure names, table names, and connection-string keys required for users/authentication, profiles/avatars, assets, games/places, and sessions.
2. For each dependency, record whether its schema is present, only referenced by code, or completely missing.
3. Search authorized original database backups, schema exports, and deployment artifacts for the missing SQL Server definitions. Inspect the configuration MDF separately and establish its provenance before using it.
4. Only after the mapping is reviewed, plan an isolated SQL Server staging instance and restore the smallest required subset. Keep credentials and connection strings in host-level secrets.

**Do not run the PostgreSQL migrations against the ASP.NET SQL Server backend, do not enable production connections, and do not run the Control Panel wipe or datastore replacement migration on any database containing data to retain.**

## Source paths

- Legacy database catalogue: `roblox-website/Assemblies/Mssql/Roblox.MssqlDatabases/Roblox.MssqlDatabases/RobloxDatabase.cs`
- Legacy connection settings: `roblox-website/Assemblies/Mssql/Roblox.MssqlDatabases/Roblox.MssqlDatabases.Properties/Settings.cs`
- Generic legacy EF context: `roblox-website/Assemblies/Entities/Roblox.EntityFrameworkCore/Implementation/RobloxDbContext.cs`
- Legacy SQL Server layer: `roblox-website/Assemblies/Mssql/Roblox.Mssql/Roblox.Mssql/Database.cs`
- Separate PostgreSQL migrations: `roblox-webserver/Database/Sql/`
- PostgreSQL migration runner: `roblox-webserver/Tools/Control Panel/Control Panel/Functions/DatabaseUtilities.cs`
- SQL Server configuration relay: `roblox-webserver/Extras/Relays/Roblox.Configuration/`
