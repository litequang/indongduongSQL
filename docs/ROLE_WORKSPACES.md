# Role workspaces

All roles share UI tokens and primitives. Module eligibility and priorities live in src/components/workspaces.ts. AppShell groups the visible links and navigation.ts provides their icons and labels. Backend capability checks are in shared/contracts.ts, shared/business.ts and server routes. Menu visibility does not grant API authority.

| Role | Dashboard and primary navigation | Usable actions through Phase 02A |
|---|---|---|
| DEVELOPER | System, users, settings, storage, audit | All staff hierarchy management, own profile, settings, audit, customers/import, sales and designs |
| ADMIN | Overall administration, users, settings, operations | Manage six lower roles, own profile, settings, audit, customers/import, sales and designs |
| MANAGER | Production control, finishing, warehouse | Directory, own profile/password, customers/import, sales and designs. Production queues pending |
| SALE | Customers, sales orders, shipment progress | Directory, profile/password, customers/import, sales lifecycle and saved designs |
| DESIGNER | Design queue, samples/imposition, production/plates | Directory, profile/password, sales draft creation and design versioning. Technical queue pending |
| PRINTER | Assigned print work, acceptance/ACK/start/completion, plates | Directory, profile/password, read configuration; task actions pending |
| FINISHER | Per-product finishing queue and explicit confirmation | Directory, profile/password, read configuration; queue pending |
| WAREHOUSE | Finished goods, dispatch and delivery | Directory, profile/password, read configuration; stock actions pending |

The dashboard shows the signed-in user's name, role workspace, Vietnam date, role shortcuts and up to five recently updated production orders. Select a stage to filter the list or select it again to clear. Counts are the server totals for four specific stages across all dates. Other stages such as accepted and cancelled remain accessible in the full list. Printer queries are assignment-scoped and draft visibility is unchanged. Only users with canCreateProductionOrder see the new-order shortcut. Administrative activity comes from SQL audit rows.

The table above records the initial Phase 02A scope. FEATURE_PARITY_MATRIX.md tracks the subsequent workflow and access releases.

Mobile bottom navigation contains overview, the role's first operational module, profile and an additional menu. Tablet rail retains full menu availability through icon titles; larger desktop supports expanded/collapsed sidebar. Specialist-role backend policies remain exact and do not gain management inheritance from a dashboard.
