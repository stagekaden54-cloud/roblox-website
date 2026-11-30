# BLOCK16 Legacy Data-Access Dependency Map

**Audit date:** 2026-11-30  
**Source:** `stagekaden54-cloud/roblox-website@2016`  
**Purpose:** Map concrete legacy SQL Server dependencies for a minimum viable BLOCK16 restoration slice.

## Executive summary

The legacy source contains real SQL Server data-access classes, connection-key assignments, and stored-procedure contracts. This is substantially more useful than the database-name catalogue alone: it identifies which logical database a class targets and the procedure names the original application expects.

It still does **not** provide the stored-procedure definitions or table schemas. The names below are contracts observed in C# code, not proof that matching procedures exist in any recovered database.

The most important findings:

- Account records use `RobloxAccounts` and procedures with the `AccountsV2_*` prefix.
- User records use `RobloxUsers` and `UsersV2_*` procedures.
- Session tokens use `RobloxAuthentication` and `SessionTokensV2_*` procedures.
- Assets and asset versions are split between `RobloxAssets` and `RobloxAssetVersions`.
- Avatar records use `RobloxAvatars`.
- A place-to-game-pass relationship uses `RobloxGamePasses`.
- Several visible legacy game HTTP handlers are placeholders, not working game-server implementations.

**Recommendation:** Start with read-only SQL Server schema discovery and recovery of the account/user/authentication procedure contracts. Do not implement new SQL tables or activate login/game endpoints until the exact original schemas and security behavior are recovered and reviewed.

## 1. Evidence and limitations

The following files were read directly from the `2016` branch:

| Area | Source file |
|---|---|
| Account | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AccountDAL.cs` |
| User | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/UserDAL.cs` |
| Account status | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AccountStatusDAL.cs` |
| Account email | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AccountEmailAddressDAL.cs` |
| Account security tickets | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AccountSecurityTicketDAL.cs` |
| Session token | `Assemblies/Platform/Authentication/Roblox.Platform.Authentication/Roblox.Platform.Authentication.Entities/SessionTokenDAL.cs` |
| Asset | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AssetDAL.cs` |
| Asset version | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/AssetVersionDAL.cs` |
| User avatar | `Assemblies/Roblox Server Class Library/Roblox/UserAvatarDAL.cs` |
| Place game pass | `Assemblies/Roblox Server Class Library/Roblox.DataAccess/PlaceGamePassDAL.cs` |
| Game HTTP handlers | `Website/Game/*.ashx.cs` |

This is a source-level dependency map. It does not include runtime SQL tracing, a database connection, a schema export, or execution of any stored procedure.

## 2. Dependency map

| Capability | DAL / component | Logical database | Observed procedure contracts |
|---|---|---|---|
| Account lookup | `AccountDAL` | `RobloxAccounts` | `AccountsV2_GetAccountV2ByID`, `AccountsV2_GetAccountsV2ByIDs`, `AccountsV2_GetAccountV2ByName` |
| User lookup | `UserDAL` | `RobloxUsers` | `UsersV2_GetUserV2ByID`, `UsersV2_GetUserV2ByAccountID`, `UsersV2_GetUserV2sByIDs` |
| Account status | `AccountStatusDAL` | `RobloxAccounts` | `AccountStatuses_GetAccountStatusByID`, `AccountStatuses_GetAccountStatusByValue`, `AccountStatuses_GetAllAccountStatusIDs`; insert/update/delete contracts also present |
| Account email | `AccountEmailAddressDAL` | `RobloxEmailAddresses` | `AccountEmailAddresses_GetAccountEmailAddressByID`, `AccountEmailAddresses_GetTotalNumberOfValidAccountEmailAddressesByAccountID`, `AccountEmailAddresses_GetAccountEmailAddressesByIDs`; insert/update/delete contracts also present |
| Account security tickets | `AccountSecurityTicketDAL` | `RobloxAccountSecurity` | `AccountSecurityTickets_GetAccountSecurityTicketByID`, `AccountSecurityTickets_GetAccountSecurityTicketByGUID`, `AccountSecurityTickets_GetTotalNumberOfValidAccountSecurityTicketsByAccountID`; insert/update/delete contracts also present |
| Session tokens | `SessionTokenDAL` | `RobloxAuthentication` | `SessionTokensV2_GetSessionTokenByID`, `SessionTokensV2_GetSessionTokenByToken`, `SessionTokensV2_InsertSessionToken`, `SessionTokensV2_UpdateSessionTokenByID`, `SessionTokensV2_DeleteSessionTokenByID` |
| Asset metadata | `AssetDAL` | `RobloxAssets` | `AssetsV2_GetAssetByID`, `AssetsV2_InsertAsset`, `AssetsV2_UpdateAssetByID`, `AssetsV2_DeleteAssetByID`, plus creator/toolbox paging contracts |
| Asset versions | `AssetVersionDAL` | `RobloxAssetVersions` | `AssetVersionsV2_GetAssetVersionByID`, `AssetVersionsV2_GetAssetVersionByAssetIDAndVersionNumber`, `AssetVersionsV2_InsertAssetVersion`, `AssetVersionsV2_UpdateAssetVersionByID`, `AssetVersionsV2_DeleteAssetVersionByID`, plus version-list paging contracts |
| Avatar records | `UserAvatarDAL` | `RobloxAvatars` | `UserAvatars_GetUserAvatarByID`, `UserAvatars_GetOrCreateUserAvatar`, `UserAvatars_GetUserAvatarIDs`, `UserAvatars_GetUserAvatarsByIDs`, `UserAvatars_UpdateUserAvatarByID`, `UserAvatars_DeleteUserAvatarByID` |
| Place/game-pass relation | `PlaceGamePassDAL` | `RobloxGamePasses` | DAL exposes insert/update/delete, get-by-ID, place/pass ID paging, and total-count methods; exact procedure strings require a full method-body review |

### Interpretation

- Account and user records are distinct data domains and use separate database keys.
- Authentication is not just an account lookup: session tokens and account-security tickets live in separate logical databases.
- Asset metadata and asset-version history are separate database domains.
- The avatar DAL stores avatar records in `RobloxAvatars`; this class alone does not prove all avatar appearance data or asset ownership is contained there.
- A place/game-pass relationship is not sufficient evidence for a full place, universe, or game persistence schema.

## 3. User profile and avatar boundary

The audited code gives a reliable minimum distinction:

1. `AccountDAL` represents account-level identity records.
2. `UserDAL` represents user-level records and includes lookup by account ID.
3. `UserAvatarDAL` represents avatar records, with get-or-create and update/delete contracts.
4. `UserSettingDAL` exists in the Platform Users/Settings area and should be traced next for profile preferences.

Do not collapse these into one users table. The source explicitly assigns them to different logical databases and DALs. A complete profile restoration still needs the actual settings, avatar composition, avatar asset, and relationship dependencies mapped.

## 4. Game and place runtime status

The following handlers were read in full:

| Handler | Current source behavior | Assessment |
|---|---|---|
| `Website/Game/Join.ashx.cs` | Writes an empty JSON object | Placeholder |
| `Website/Game/GetCurrentUser.ashx.cs` | Writes `0` | Placeholder |
| `Website/Game/LoadPlaceInfo.ashx.cs` | Writes `Hello World` | Placeholder |
| `Website/Game/GameServer.ashx.cs` | Writes `Hello World` | Placeholder |
| `Website/Game/Visit.ashx.cs` | Writes `Hello World` | Placeholder |

These handlers do not demonstrate functional authentication, place loading, server allocation, or visit tracking. Restoring a game catalog or place record in the website must not be confused with restoring the game-server protocol or a functioning client join flow.

The `PlaceGamePassDAL` provides evidence for one relationship in the game/economy area. The current inspection did not establish a complete place/universe DAL or game-server persistence dependency chain.

## 5. Minimum viable restoration order

| Priority | Slice | Required logical databases | Exit criteria |
|---|---|---|---|
| P0 | Schema and procedure recovery | Accounts, Users, Authentication, AccountSecurity, EmailAddresses | Verified original table definitions, stored-procedure definitions, indexes, constraints, and version provenance; no production credentials |
| P1 | Read-only account/user lookup | Accounts, Users | DAL calls execute against an isolated restored copy; correct account-to-user relationship verified |
| P2 | Authentication foundations | Authentication, AccountSecurity, EmailAddresses | Session-token lifecycle and security-ticket rules documented and independently reviewed; no public login enablement yet |
| P3 | Basic user profile | Users, UserSetting, Avatars | Profile and avatar reads verified from recovered schemas; writes tested only against disposable staging data |
| P4 | Asset metadata and versions | Assets, AssetVersions, Files/Content as required by traced callers | Asset metadata and version relationships verified against original procedures |
| P5 | Place and game catalog | Games / GameService / GamePasses and any further dependencies found | Place/universe records and game-pass relationships verified; no game-server launch claims |
| P6 | Game runtime | Presence, GameService, GamePersistence and further runtime dependencies | Protocol, server allocation, authentication, and persistence independently restored and tested |

The priority order is a proposed restoration sequence, not proof that each listed database alone is sufficient. Each feature's call graph must be traced before its dependency set is considered complete.

## 6. Required next investigation

Before writing schema code, recover the following evidence from an authorized original SQL Server backup, schema-only export, deployment package, or other verifiable source:

- Table, view, function, trigger, and stored-procedure definitions for the P0 databases.
- SQL Server version and compatibility level.
- Foreign keys, indexes, constraints, collation, and required SQL types.
- Stored-procedure parameter names/types and result-set columns, compared with each DAL's parameter construction and reader mapping.
- Any cross-database references and SQL Agent jobs or scheduled processes required by those procedures.
- Provenance and date/version of every recovered database artifact.

For a backup, restore only into an isolated disposable SQL Server instance. For schema-only recovery, inspect the export before applying it. Do not run unknown scripts against a shared database.

## 7. Explicit non-goals and safety controls

This map does not authorize or perform any of the following:

- Provisioning all 179 legacy databases.
- Connecting to an unknown or production SQL Server.
- Enabling account registration, public login, session issuance, or password reset.
- Replacing SQL Server with the separate PostgreSQL rewrite.
- Creating speculative tables or stored procedures based on names alone.
- Activating the placeholder game handlers.
- Importing live user data or secrets.

All future database work should use least-privilege staging credentials, encrypted transport with certificate validation, disposable test data, and reviewed migrations with backup/rollback plans.

## 8. Source links

- [Legacy 2016 branch](https://github.com/stagekaden54-cloud/roblox-website/tree/2016)
- [AccountDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Roblox%20Server%20Class%20Library/Roblox.DataAccess/AccountDAL.cs)
- [UserDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Roblox%20Server%20Class%20Library/Roblox.DataAccess/UserDAL.cs)
- [SessionTokenDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Platform/Authentication/Roblox.Platform.Authentication/Roblox.Platform.Authentication.Entities/SessionTokenDAL.cs)
- [AssetDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Roblox%20Server%20Class%20Library/Roblox.DataAccess/AssetDAL.cs)
- [AssetVersionDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Roblox%20Server%20Class%20Library/Roblox.DataAccess/AssetVersionDAL.cs)
- [UserAvatarDAL.cs](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Assemblies/Roblox/UserAvatarDAL.cs)
- [Join handler](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Website/Game/Join.ashx.cs)
- [GetCurrentUser handler](https://github.com/stagekaden54-cloud/roblox-website/blob/2016/Website/Game/GetCurrentUser.ashx.cs)
