# Grok / Cursor automatic reads — candidate, not enabled

This is an isolated normalization prototype for a future automatic reader. It is **not loaded by the extension**, does not add host permissions, and does not claim live compatibility.

## Evidence and product decisions (2026-12-24)

- [Grok official usage help](https://grok.com/help/usage-and-limits/how-do-i-check-my-usage) documents the weekly total, product breakdown and reset time. Its public mobile illustration shows a weekly SuperGrok limit, a percent of total and product shares. The authenticated web DOM may differ.
- [Grok Build usage limits](https://grok.com/help/models-and-usage/usage-limits) distinguishes the shared weekly included pool under The X Subscription, accessed through the Grok usage dashboard, from legacy monthly Build-model and Other-model pools in the Cursor Spending tab.
- [The X Subscription](https://grok.com/help/the-x-subscription/overview) documents the shared allowance across Grok and Grok Build. Workspace and subscription vary. No plan conversion, purchase or login changes are part of this task.

Do not treat Chat/Build/Voice/Imagine allocation as separate remaining allowances. Do not add equal-looking percentages across two websites: they may be a single included pool or different accounts. A user must explicitly select one verified workspace/source; a legacy usage source can have two genuinely separate metric rows. No balances, charges, employee identities, full page text, cookies, account identifiers, keys, or chat content are retained.

## Implementation gates before activating automatic reads

1. Verify the exact authenticated web URL and small usage-card DOM in a user-authorized, identifiable personal or own-member view. Do not inspect an organization's aggregate usage or other members. If organization view cannot isolate the current member, stop. Do not upload live samples; build only synthetic fixture values.
2. Verify exact label and percentage orientation and explicit plan context; map shared weekly vs legacy monthly, and unknown or ambiguous values must refuse.
3. Register a single Grok/Cursor family card and explicit source selection; individually requested host permissions; route guard before/after injection. Disable/remove clears cache. Preserve original reset string, not an inferred date.
4. Verify actual authentic page parsing and runtime extension behavior; separately test mocked DOM, wrong routes, duplicate workspace/source refusal, absence of required grants, history, and previous four providers.
5. Only then advertise automatic support, after review. No current manifest/runtime change. No actual account compatibility claimed.

`lib/grok-usage-candidate.js` has only pure transformations based on documented concepts, with fictional tests. The official screenshots are not copied into this repository.
