# BLOCK16 Configuration and Security Audit

## Scope

This audit covers the legacy ASP.NET configuration provider, its local fallback, the checked-in configuration files used by the website, and the initial restoration changes. It is not a full penetration test, Git-history secret scan, or production deployment review.

## Canonical configuration provider

The canonical implementation is:

`Assemblies/Configuration/Roblox.Configuration/Roblox.Configuration/Provider.cs`

The duplicate root-level stub has been removed. The project now compiles the canonical implementation directly.

The provider supports local settings and the legacy remote configuration service. BLOCK16 keeps the remote service disabled by default because the existing client does not implement request authentication and its write method places setting values in URL query parameters. HTTPS alone does not address those design issues. Do not enable the legacy remote service until its owner, authentication, authorization, logging, and transport contract have been independently reviewed.

The provider now honors `useService="False"` even when a service endpoint is present. If remote service use is explicitly enabled, the configured endpoint must be an absolute HTTPS URL with no embedded credentials, query string, or fragment.

## Environment overrides

Process environment variables override local-file and remote values. This is intended for IIS App Pool / host-level secret injection and deployment configuration, not for committing secrets.

Variable naming:

1. Start with `BLOCK16_SETTINGS__`.
2. Take the complete setting name `GroupName.PropertyName`.
3. Replace each period with two underscores.
4. Convert the result to uppercase.

Example:

`Roblox.Configuration.Properties.EnvironmentSettings.EnvironmentApiKey`

becomes:

`BLOCK16_SETTINGS__ROBLOX__CONFIGURATION__PROPERTIES__ENVIRONMENTSETTINGS__ENVIRONMENTAPIKEY`

The same convention applies to connection-string settings exposed through the legacy SettingsProvider. String values remain strings; other supported setting types are converted using invariant TypeConverters. Invalid values fail configuration loading with the variable and setting names only; the supplied value is never included in the error.

Precedence is: process environment override, then existing local override / legacy service value, then the setting's declared default.

## Secret and machine-key handling

- The checked-in `EnvironmentApiKey` setting is empty. Do not populate it in a tracked file.
- The sample environment URLs use reserved `.example.invalid` domains and are not live endpoints.
- The tracked machine-key values were placeholders rather than deployable key material. They have been replaced with `AutoGenerate,IsolateApps`, which is only a single-IIS-host development/staging fallback.
- Production must replace `Website/App_Data/Configuration/machinekey.config` during deployment with unique high-entropy keys from a secret manager. A multi-node deployment must use the same protected keys on every node.
- Database connection strings, API keys, password-hashing keys, machine keys, and signing keys must be injected by the host/deployment environment and must not be committed.
- A credential previously present in older repository history must be treated as exposed until its owner confirms it was inert or rotates it. Cleaning the current branch does not remove credentials from Git history or other branches.

## Logging

The file-based override parser previously included the full XML file contents in a parse-error log message. That could disclose credentials if a future override file contains secrets. The log now records the exception type without logging file contents or supplied values.

## Remaining blockers

- No production database connection strings or database credentials are configured.
- No staging database has been provisioned or migrated.
- The legacy remote configuration client has no visible client-authentication mechanism and should remain disabled.
- Production machine keys still need secure deployment-time injection.
- Repository-wide and Git-history secret scanning, credential rotation, dependency provenance, and license review remain separate tasks.
- This code change restores configuration ingestion; it does not activate signup, authentication, game joining, billing, asset uploads, or production traffic.
