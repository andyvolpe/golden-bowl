# Item lifecycle: archive versus delete versus hide in inventory, pantry and list apps

Scope: what Grocy, Pantry Check, NoWaste, KitchenPal, AnyList, Paprika, Sortly, Airtable, Notion, Linear and Things 3 do when a user wants an item gone; what happens to history and references; how the control is discovered on a phone; what Apple HIG, Material and NN/g say; whether archived items can be found again; and evidence about users expecting the word "delete". Single-owner phone app, no permissions model. Findings are reported before any recommendation. Research date: 2026-12-03.

Method note: Grocy's docs are its changelog and its `strings.pot` localisation file (the UI copy itself), both primary. Pantry Check, NoWaste and KitchenPal publish no help centre that search could find, so their behaviour is reconstructed from App Store release notes (developer-written, primary but thin) and user reviews (secondary, flagged as such). Material 3's own guideline pages at m3.material.io are JavaScript-rendered and returned no text to the fetcher, so Material guidance comes from the Material Components Android docs on GitHub, Android developer docs, and search snippets of the legacy material.io pages, each flagged.

## Key question 1: Which apps distinguish "I am out of this" (quantity zero) from "I no longer want to track this", and what do they call the two?

### Takeaway
Only Grocy and Paprika make the distinction explicit in the product. Grocy calls the second state "disabled" (an "Active" checkbox on the product) and warns at delete time to consider disabling instead; Paprika has an "In Stock" checkbox tied to quantity but no documented "stop tracking" state apart from deletion. The consumer pantry apps (Pantry Check, NoWaste, KitchenPal) model "finished / spoiled / consumed" as the end of an item's life and treat "delete" as the only other exit. Linear is the clearest general-purpose precedent for separating the two concepts, and it did so because users were misusing archive as delete.

### Cited Findings

**Grocy (self-hosted ERP for the home)**
- v3.0.0 (2020-12-22): "Products can now be disabled to keep the history/journal, but hide it everywhere, without deleting it" — [Grocy changelog](https://grocy.info/changelog)
- Same release: "deleting a product now explicitly also deletes its journal and all other references" — [Grocy changelog](https://grocy.info/changelog)
- Same release, a separate third state: "Products can now be hidden from the stock overview page, even if they are in stock" (the "Never show on stock overview" option, off by default; a v3.0.1 fix on 2021-01-05 corrected it being unintentionally on for new products) — [Grocy changelog](https://grocy.info/changelog)
- UI copy for that option, from the localisation source: msgid "Never show on stock overview", help text "The stock overview page lists all products which are currently in stock or below their min. stock amount - enable this..." — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- The delete confirmation copy: msgid "Are you sure you want to delete product \"%s\"?" followed by "This also removes any stock amount, the journal and all other references of this product - consider disabling it instead, if you want to keep that and just hide the product." — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- The master-data list has a filter msgid "Show disabled" (and a status word "Disabled"); there is no "Show inactive" string — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- v4.0.0 (2023-07-29) extended the same pattern to other entities: locations, stores, quantity units, product groups and task categories can be disabled to "keep them for existing references without deleting them, but to hide them everywhere for selections", "Like already possible for products/chores/batteries" — [Grocy v4.0.0 release notes](https://newreleases.io/project/github/grocy/grocy/release/v4.0.0)
- Grocy also has a distinct "out of stock" notion separate from both: v3.2.0 (2022-02-11) added the product option "Treat opened as out of stock" (help text: "When enabled, opened items will be counted as missing for calculating if this product is below its minimum stock amount"); v4.0.0 "Added a filter option to only show currently out-of-stock products on the products list (master data) page"; v4.4.0 (2025-01-24) "Added a new stock setting (top right corner settings menu) 'Show all out of stock products' to optionally also show all out of stock products on the stock overview page", applying to "all (active) products" — [Grocy changelog](https://grocy.info/changelog); [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot); [grocy/grocy#2398](https://github.com/grocy/grocy/issues/2398)
- Issue #2398 (opened 2023-12-09, closed 2025-01-15 for v4.4.0) records the motivating confusion: searching the stock overview for an out-of-stock product with no minimum amount "returns nothing, which causes confusion about whether the product exists." The maintainer initially proposed a per-product option "Always show on stock overview"; the user wanted a page-level filter; the shipped fix was a global stock setting, disabled by default — [grocy/grocy#2398](https://github.com/grocy/grocy/issues/2398)
- A separate "Disable own stock" product option (v3.3.0, 2022-04-08) exists for parent products: "When enabled, this product can't have own stock, means it will not be selectable on purchase (useful for parent products...)" — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot); [Grocy changelog](https://grocy.info/changelog)
- Unverified: a JavaScript fragment attributed to Grocy's product form (surfaced via a third-party dataset mirror, not the Grocy repo) sets `active = 0` via the API and appears to block deactivation while the product still has stock. Treat as unconfirmed until checked against Grocy source — [third-party mirror of products.js](https://huggingface.co/datasets/lambdasec/cve-single-line-fixes/blob/a7096eeacf2f79b1ca8fd0345da2c034775990e8/JavaScript/products.js)

**Paprika Recipe Manager (v4 help, Mac and iOS)**
- Pantry items have an `In Stock` checkbox that follows quantity: "stepping the quantity down to zero marks the item out of stock" — [Paprika Mac help: Pantry](https://www.paprikaapp.com/help/v4/mac/pantry/)
- On iOS, "lowering the quantity to zero marks an item out of stock, and that turning off `In Stock` leaves the quantity unchanged" — [Paprika iOS help: Pantry](https://www.paprikaapp.com/help/v4/ios/pantry/)
- Pantry Actions are: Copy to Grocery List (all / expired / out-of-stock / selected), Move to Grocery List (same choices), Email, Print. No "archive", "hide" or "stop tracking" action is documented. Deletion of pantry items is not documented on the pantry page at all — [Paprika Mac help: Pantry](https://www.paprikaapp.com/help/v4/mac/pantry/); [Paprika iOS help: Pantry](https://www.paprikaapp.com/help/v4/ios/pantry/)
- Sorting includes "In Stock" as a sort key, so out-of-stock items remain in the list rather than disappearing — [Paprika Mac help: Pantry](https://www.paprikaapp.com/help/v4/mac/pantry/)

**Pantry Check (Sunroom Labs, iOS)**
- Release note v2.8.6 (2023-10-10): "Long-press on items in the inventory screen for quick actions to mark as finished/spoiled" — [App Store: Pantry Check - Grocery List](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Release note v2.9.1 (2025-06-18): "Checked-out items are moved to receipts, visible in the Purchase History section of the Shopping screen" — [App Store: Pantry Check - Grocery List](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- The description lists a "Current inventory & usage timeline" and a "%used" slider is mentioned by a reviewer as sitting "too close to the 'finished' button" (user review, secondary) — [App Store: Pantry Check - Grocery List](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- The listing never uses "delete", "archive", "out of stock" or "undo"; one reviewer states there is "no 'undo' button for inventory or shopping lists" (user review, secondary) — [App Store: Pantry Check - Grocery List](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)
- Caution: a different, unrelated app also titled "Pantry Check" (App Store id 6670480023) advertises "swipe-to-delete"; do not conflate it with the Sunroom Labs app — [App Store id6670480023](https://apps.apple.com/us/app/id6670480023)

**NoWaste (KH Creations ApS, iOS)**
- Release notes: 8.0.1 "Add to shopping list via consumed items"; 8.0.9 "you can now swipe both left and right on food items" (directions not explained); 8.1.4 "Scan to find and edit/delete items"; 8.1.6 "can now confirm before deleting an inventory" — [App Store: NoWaste](https://apps.apple.com/us/app/nowaste-food-inventory-list/id926211004)
- A 2019 user review describes the exit choices for an item as "whether its been wasted, eaten or just delete it" (secondary, old) — [App Store: NoWaste](https://apps.apple.com/us/app/nowaste-food-inventory-list/id926211004)

**KitchenPal (iCuisto Pte. Ltd., iOS)**
- No official text on removal. Reviewers: "when you mark that you've used an item it can be automatically added to your list" and "Removing an item will automatically add it to your shopping list" (secondary) — [App Store: KitchenPal](https://apps.apple.com/us/app/kitchenpal-pantry-inventory/id1084982489)

**AnyList (shopping list, not an inventory)**
- The soft state is "crossed off"; crossed-off items can be shown or hidden and restored, and "Recent items" (via a clock icon) lists items "recently crossed off or deleted from a list". Swiping a recent item right to left deletes it and "will also remove them from the autocomplete suggestions" — [AnyList help: Recent items](https://help.anylist.com/articles/recent-items); [AnyList help topic](https://help.anylist.com/topics/lists/favorite-items-recent-items-starter-lists)

**Linear (issue tracker, general-purpose precedent)**
- 2021-04-15 changelog: Linear removed manual archiving because "most users used the archive as a trash can for issues that they wanted to delete", and declared the split: the archive is "something that Linear should manage for you while deleting issues is your own choice" — [Linear changelog 2021-04-15](https://linear.app/changelog/2021-04-15-auto-archive-cycles-and-projects-and-deleting-issues)
- Current docs: "no option to manually archive items"; closed issues are archived automatically after an inactivity period set in Team Settings > Automations — [Linear docs: Delete and archive issues](https://linear.app/docs/delete-archive-issues)

**Todoist (list app, for contrast)**
- "You can only archive sections and projects. You can instead either complete or delete individual tasks." — [Todoist help: Introduction to projects](https://www.todoist.com/help/articles/-TLTjNftLM)

### Inferences
- Among the kitchen apps, Grocy is the only one with a named "stop tracking" state, and it labels it with the Active/Disabled vocabulary rather than Archive. Its delete dialog actively redirects users toward disabling, which is the clearest in-product acknowledgement that users reach for Delete when they mean Hide.
- The consumer pantry apps collapse "no longer want to track" into "finished" plus "delete", and their reviews (no undo, finished button too close to a slider) show the cost of that collapse.
- Linear's and Todoist's rule, that leaf items are completed or deleted while containers are archived, is the opposite of what a pantry needs: a pantry item is a container of history (ledger rows) and recipe references, so it behaves more like Linear's project than Linear's issue.

### Gaps
- No primary source found for how Pantry Check, NoWaste or KitchenPal label a "stop tracking" state, or whether one exists; none publishes a help centre that search surfaced.
- Paprika's help does not document pantry item deletion at all (Mac or iOS); only recipe deletion is documented.
- Grocy's "Active" option has no help text in `strings.pot` (the msgid "Active" stands alone); the behaviour is documented only in the changelog.

## Key question 2: Where does the destructive control live on the item screen in each app, is it a word, a button or a menu, and how are confirmation and undo handled?

### Takeaway
Three placements recur: a swipe on the row (AnyList, NoWaste, Pantry Check's long-press), an overflow "⋯" menu containing the word Delete (Sortly, Notion, Linear's context menu), or a red Delete inside an edit screen (Grocy's master-data form, Things on iOS via a toolbar). Confirmation is the norm where there is no trash (Things iOS, Grocy, NoWaste as of 8.1.6, AnyList filters); undo-without-confirmation is the norm where a trash exists (Linear, Notion, Paprika recipes, Things Mac). Sortly's mobile flow is the one that collects a reason and note before the confirm button.

### Cited Findings

**Grocy**
- Deletion is from the products master-data page, with a modal confirm whose text is "Are you sure you want to delete product \"%s\"?" plus the warning and "consider disabling it instead" hint quoted above — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Stock transactions, as distinct from products, have undo: "Undo transaction" exists, with failure copy "This booking cannot be undone" and "Booking has subsequent dependent bookings, undo not possible". v1.22.0 added "a journal for stock bookings" with undo; v3.1.0 (2021-07-16) fixed "undoing a consume or open action from the success notification on the stock entries page" — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot); [Grocy changelog](https://grocy.info/changelog)
- v4.0.0: "Each row on the stock journal now also has a context-/more menu for quick access to product related actions" — [Grocy v4.0.0 release notes](https://newreleases.io/project/github/grocy/grocy/release/v4.0.0)

**AnyList**
- Recent items: "swipe from right to left to delete items" with no confirmation or undo mentioned — [AnyList help: Recent items](https://help.anylist.com/articles/recent-items)
- Filters: "Swipe right-to-left on the filter you wish to remove. Tap the Delete button. Tap Delete to confirm." (swipe, then word, then confirm) — [AnyList help: Delete filter](https://help.anylist.com/articles/delete-filter/)
- Item Details opens from "the pencil icon next to an item" on iOS/Android and lists quantity, notes, category, favourite, photo, price, store; the help page lists no Delete button on that screen — [AnyList help: Item Details](https://help.anylist.com/articles/feature-overview-item-details/)
- Undo: "The iOS app supports Shake to Undo, so you can restore the most recently crossed off item" — [AnyList help: Restore crossed off item](https://help.anylist.com/articles/restore-crossed-off-item)

**Paprika**
- Recipes: "Deleted recipes will go into the `Trash`"; "To undo the deletion, right-click on the recipe and choose the `Undo Delete` action"; "To permanently delete the recipe, go to the trash category on the main recipes view and click Empty Trash." And: "Only recipes go into the trash: all other items (meals, groceries, etc) are deleted immediately when you select them for deletion." — [Paprika Mac help: Editing recipes](https://www.paprikaapp.com/help/v4/mac/editingrecipes/)

**Sortly**
- Web: "Select the three-dot menu next to the item or folder, then select Delete"; the item "moves to the Trash". Mobile: tap the three-dot menu, tap Delete, optionally add a reason and a note, then tap the confirm button labelled "Delete 1 Item" — [Sortly help: Can I delete or restore items and folders?](https://help.sortly.com/hc/en-us/articles/360009168491-Can-I-delete-or-restore-items-and-folders)
- Multi-select delete exists and also routes to Trash — [Sortly help: How do I delete multiple items at once?](https://help.sortly.com/hc/en-us/articles/41551222850075-How-do-I-delete-multiple-items-at-once)

**Notion**
- Page: hover in sidebar, `•••` (or right-click), "Move to Trash"; or `•••` at top right of the page, "Move to Trash". Blocks: `⋮⋮` handle, `Delete`. Mobile blocks: tap `•••`, then `Delete`; Trash is reached from the `•••` menu at the top left of the sidebar — [Notion help: Delete & restore content](https://www.notion.com/help/duplicate-delete-and-restore-content)
- API: trash by setting `in_trash: true`; "The API does not support permanently deleting pages." — [Notion API: Trash a page](https://developers.notion.com/reference/trash-page)

**Linear**
- Delete via `Cmd/Ctrl + Delete`, the issue's contextual menu, or the command bar (`Cmd/Ctrl + K`, "Delete issue"). Undo with `Cmd/Ctrl + Z`. No confirmation prompt is described in the docs — [Linear docs: Delete and archive issues](https://linear.app/docs/delete-archive-issues)

**Things 3**
- "On the Mac, deleted to-dos and projects go to the Trash. You can recover them from there, or undo your last action by pressing ⌘ Cmd Z." On iOS/iPadOS: "Since there's no trash on iOS, all deletions are permanent which is why we've made deletions a multi-step-process. You can, however, recover the last deleted item: shake your device immediately after a deletion to recover it." — [Things support: FAQ, Restoring deleted to-dos](https://culturedcode.com/things/support/articles/2967034/)
- Things for iPhone 3.0.0 release note: "Swipe to-dos to multi-select them, then edit them all at once." A later release note refers to a "Delete confirmation" shown from the expanded to-do toolbar (bug fix wording) — [Things iPhone release notes](https://culturedcode.com/things/support/articles/2409121/)
- Search snippet attributed to a Cultured Code gestures article (not verified by direct fetch, which returned release notes): "To select a to-do, swipe it to the left"; for checklist items "swiping left deletes it"; selected to-dos are acted on from "the toolbar at the bottom of the screen" — [Things support (search snippet)](https://culturedcode.com/things/support/articles/2409121)

**NoWaste and Pantry Check**
- NoWaste 8.1.6: "can now confirm before deleting an inventory"; 8.0.9: swipe both directions on food items — [App Store: NoWaste](https://apps.apple.com/us/app/nowaste-food-inventory-list/id926211004)
- Pantry Check 2.8.6: long-press on inventory items for "quick actions to mark as finished/spoiled"; reviewer reports no undo (secondary) — [App Store: Pantry Check](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)

**Airtable**
- Records are restored from base history: "Click the base history icon next to Share in the top-right corner. Click Trash. Click Restore next to the item." Editor or creator permission is needed — [Airtable support: Managing trash](https://support.airtable.com/docs/base-trash)

### Inferences
- Where an app has a real trash (Linear, Notion, Paprika recipes, Sortly, Things Mac, Airtable), it skips the confirmation and leans on undo or restore. Where it has none (Things iOS, Grocy products, NoWaste), it adds a confirm step. This matches the platform guidance in Key question 3.
- Sortly's "reason and note, then Delete 1 Item" is the only flow found that records why something left the inventory. It is also the closest analogue to a ledger row with a note.
- Grocy places the destructive word on the master-data form, not on the stock overview row, so the everyday screen never shows Delete; the stock row's context menu offers consume, open, transfer and undo instead.

### Gaps
- Could not verify Things 3's exact iOS delete button label or the confirmation dialog copy from a primary page.
- Could not verify how an AnyList list item (not a recent item or filter) is deleted; the Item Details help page lists no Delete control.
- No primary source on where KitchenPal's delete or "used" control lives.

## Key question 3: What do Apple HIG, Material and NN/g say about confirming destructive actions, undo toasts, and the words Delete, Remove and Archive?

### Takeaway
Apple's rule is explicit: no alert for common, undoable destructive actions; an alert for uncommon, irreversible ones; verbs not "OK" on buttons; red destructive style only when the user did not deliberately choose destruction; Cancel always present and never the default. Material ranks the snackbar as low priority and optional with an Undo action, and the dialog as highest priority and required. NN/g (Nielsen, 2018) says confirmation dialogs lose power with overuse, buttons should state outcomes ("Delete file" / "Keep file"), and designers should "go to great lengths to provide undo". On words, Microsoft's style guide is the only primary source found that defines Delete against Remove; Apple's HIG only prescribes the destructive style for "Delete or Remove" menu items.

### Cited Findings

**Apple HIG, Alerts (change log: guidance for default and Cancel buttons enhanced 2024-02-02)**
- "Avoid displaying alerts for common, undoable actions, even when they're destructive. For example, you don't need to alert people about data loss every time they delete an email or file because they do so with the intention of discarding data, and they can undo the action. In comparison, when people take an uncommon destructive action that they can't undo, it's important to display an alert in case they initiated the action accidentally." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- "Create succinct, logical button titles. Aim for a one- or two-word title that describes the result of selecting the button. Prefer verbs and verb phrases that relate directly to the alert text... Always use 'Cancel' to title a button that cancels the alert's action." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- "Avoid using OK as the default button title unless the alert is purely informational... A specific button title like 'Erase,' 'Convert,' 'Clear,' or 'Delete' helps people understand the action they're taking." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- "Use the destructive style to identify a button that performs a destructive action people didn't deliberately choose. For example, when people deliberately choose a destructive action — such as Empty Trash — the resulting alert doesn't apply the destructive style to the Empty Trash button because the button performs the person's original intent." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- "If there's a destructive action, include a Cancel button to give people a clear, safe way to avoid the action... Note that you don't want to make a Cancel button the default button. If you want to encourage people to read an alert and not just automatically press Return to dismiss it, avoid making any button the default button." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- "Use an action sheet — not an alert — to offer choices related to an intentional action." — [Apple HIG: Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)

**Apple HIG, Action sheets**
- "Although an alert can also help people confirm or cancel an action that has destructive consequences, it doesn't provide additional choices related to the action. More importantly, an alert is usually unexpected" — [Apple HIG: Action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets)
- "If necessary, provide a Cancel button that lets people reject an action that might destroy data. Place the Cancel button at the bottom of the action sheet" — [Apple HIG: Action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets)
- "Make destructive choices visually prominent. Use the destructive style for buttons that perform destructive actions, and place these buttons at the top of the action sheet where they tend to be most noticeable." — [Apple HIG: Action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets)
- The Mail example: cancelling a draft offers "delete the draft, or save the draft" in an action sheet — [Apple HIG: Action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets)

**Apple HIG, Undo and redo**
- "People expect undo and redo to let them reverse their recent actions, so they're likely to try undoing — often multiple times — until something changes." — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- "Help people predict the results of undo and redo as much as possible. On iPhone, for example, you can describe the result in the alert that displays when people shake the device" — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- "Show the results of an undo or redo... it's crucial to highlight the result of each undo and redo to keep people from thinking that the action had no effect" — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- "Let people undo multiple times. Avoid placing unnecessary limits on the number of times people can undo or redo." — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- "Provide undo and redo buttons only when necessary. People generally expect to initiate undo and redo in system-supported ways, such as... shaking their iPhone." iOS: "people can use a three-finger swipe to initiate an undo or redo, or shake their iPhone." Alert title format: prefix "Undo " plus "an additional word or two", e.g. "Undo Name" — [Apple HIG: Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)

**Apple HIG, Context menus (changelog 2023-12-05)**
- "Although a context menu provides convenient access to frequently used items, it's hidden by default, so people might not know it's there." — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)
- "Always make context menu items available in the main interface, too." — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)
- "In iOS, iPadOS, and visionOS, warn people about context menu items that can destroy data. If you need to include potentially destructive items in your context menu — such as Delete or Remove — list them at the end of the menu and identify them as destructive... The system can display a destructive menu item using a red text color." — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)
- "Hide unavailable menu items, don't dim them." — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)

**Apple HIG, Lists and tables**
- "In iOS and iPadOS, people must enter an edit mode before they can select table items." The page contains no guidance on swipe actions — [Apple HIG: Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)

**Material (M3 guideline pages did not render; sources below are Material's GitHub component docs, Android developer docs, and search snippets of the legacy material.io pages)**
- "Snackbars provide brief messages about app processes at the bottom of the screen." "They shouldn't interrupt the user experience, and they don't require user input to disappear." Actions are for "undoing an action that was just taken, or retrying an action that had failed." "Snackbars are automatically dismissed when the action is clicked." Durations are `LENGTH_SHORT` / `LENGTH_LONG` presets, no seconds given — [Material Components Android: Snackbar](https://github.com/material-components/material-components-android/blob/master/docs/components/Snackbar.md)
- "Dialogs inform users about a task and can contain critical information, require decisions, or involve multiple tasks." "Common use cases for basic dialogs include alerts, quick selection, and confirmation." "Dialogs are purposefully interruptive, so they should be used sparingly." — [Material Components Android: Dialog](https://github.com/material-components/material-components-android/blob/master/docs/components/Dialog.md)
- Android's canonical undo example: "an email app might put an undo button on its 'email archived' message. If the user taps the undo button, the app takes the email back out of the archive." — [Android developers: Add an action to a message](https://developer.android.com/develop/ui/views/notifications/snackbar/action)
- Search snippet of the legacy Material snackbar page (the page now redirects to m2.material.io and did not render): priority table "Snackbar: Low priority, Optional: Snackbars disappear automatically; Dialog: Highest priority, Required"; "To allow users to amend choices, display an 'Undo' action. A dismiss action is unnecessary, as snackbars disappear on their own by default." — [material.io/components/snackbars (snippet)](https://material.io/components/snackbars)

**Nielsen Norman Group**
- Jakob Nielsen, "Confirmation Dialogs Can Prevent User Errors — If Not Overused", 2018-02-18 (last reviewed 2026-08-07): a confirmation dialog "Asks users whether they are sure that they want to proceed with a command that they have just issued"; use for "actions with serious consequences" and especially "actions that cannot be undone"; "Do not use confirmation dialogs for routine actions"; "if you warn people too much, they stop paying attention"; buttons should be "response options that summarize what will happen for each possible response", e.g. "Delete file" and "Keep file"; "go to great lengths to provide undo" — [NN/g: Confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/)
- Angie Li, "Contextual Swipe", 2017-02-12: "Poorly implemented swipe-to-delete can lead to loss of data"; "people will accidentally remove an item unintendedly"; designers should "always ask for confirmation or provide an easy way to undo the swipe"; make sure "the undo option is highly salient on the screen"; "Burying key actions behind a contextual swipe prevents users from discovering them"; "make sure it won't interfere with other uses of swipe in your app" — [NN/g: Contextual swipe](https://www.nngroup.com/articles/contextual-swipe/)

**Words: Delete versus Remove (Microsoft Writing Style Guide, entries dated 2018-01-19, page updated 2026-10-15)**
- "delete": "Use as a verb to describe the results of using the Delete or Cut command, such as moving files to the Recycle Bin in Windows, moving items to the Deleted folder in Outlook... Don't use delete as a synonym for remove." Examples: "Delete MyFile.txt from the Windows folder. Remove the Size column from the Inbox." — [Microsoft Style Guide: delete](https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/d/delete)
- "remove": "Don't use remove to mean delete. Use remove: To describe taking an item off a list in a dialog box that has Add and Remove buttons. To describe taking a toolbar button off a toolbar or hiding displayed data, such as columns in a spreadsheet, without deleting the data." — [Microsoft Style Guide: remove](https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/r/remove)
- Apple's HIG uses "Delete or Remove" together as examples of destructive menu items and does not define either, nor "Archive" — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)

### Inferences
- Apple and NN/g converge on one decision rule: if it can be undone, do not confirm, and show the undo; if it cannot, confirm with a verb-labelled button and a Cancel. Material's priority table encodes the same rule as snackbar (optional) versus dialog (required).
- Apple's "destructive style only when not deliberately chosen" rule implies a Delete word reached through a two-step path (open item, then choose Delete) should be red; a confirm button inside a dialog the user opened on purpose need not be.
- Microsoft's split is the only formal vocabulary found: Remove hides without destroying data, Delete destroys (or trashes). Under that split, "stop tracking" an item while keeping its ledger is a Remove or an Archive, not a Delete. Neither Apple nor Material defines Archive; Gmail and Linear are the de facto definitions (out of the active view, fully retrievable).

### Gaps
- Material 3's live guideline pages for Dialogs and Snackbar could not be fetched (JavaScript-rendered). The M3 wording on button labels, 4 to 10 second durations, and "one action per snackbar" is therefore not quoted; only the Android component docs and a legacy snippet are.
- Apple's Style Guide entries for "delete" and "remove" were not retrieved (PDF too large to read in one pass); only the HIG wording is cited.
- NN/g has no article found that addresses the Archive word specifically.

## Key question 4: How do apps treat an archived or deleted item that a recipe or history still references: hide the link, show "not tracked", or block the action?

### Takeaway
Two clean models appear. Grocy's "disable" keeps every reference and the journal intact and only removes the product from pickers and the stock overview; Grocy's "delete" cascades and destroys the journal, and the dialog says so. Trash-based systems (Notion, Linear, Sortly, Airtable) keep the row and its history for a window and restore it whole. No app surveyed blocks the action because a recipe references the item; the only possible block found (Grocy refusing to deactivate while stock remains) is unverified.

### Cited Findings
- Grocy disable: "keep the history/journal, but hide it everywhere, without deleting it"; for other entities, "keep them for existing references without deleting them, but to hide them everywhere for selections" — [Grocy changelog](https://grocy.info/changelog); [Grocy v4.0.0 release notes](https://newreleases.io/project/github/grocy/grocy/release/v4.0.0)
- Grocy delete: "This also removes any stock amount, the journal and all other references of this product" — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy journal integrity across user deletion: v3.2.0 fixed "that entries for users who no longer exist were missing from the journal", i.e. the journal is meant to survive the deletion of referenced entities — [Grocy changelog](https://grocy.info/changelog)
- Grocy stock-transaction undo is blocked when later bookings depend on it: "Booking has subsequent dependent bookings, undo not possible" — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Sortly folders: "Deleting a folder also moves all items inside it to the Trash", and restoring the folder brings them back; "If the original folder still exists, the item returns to it" — [Sortly help](https://help.sortly.com/hc/en-us/articles/360009168491-Can-I-delete-or-restore-items-and-folders)
- Notion: a trashed page "can't be edited until it's restored"; the API cannot permanently delete; a separate `is_archived` field exists on pages and data-source queries accept `is_archived` to return archived pages instead of the default set, so Notion now carries both an archive flag and a trash flag — [Notion help](https://www.notion.com/help/duplicate-delete-and-restore-content); [Notion API: Trash a page](https://developers.notion.com/reference/trash-page); [Notion API upgrade guide 2026-03-11](https://developers.notion.com/guides/get-started/upgrade-guide-2026-03-11)
- Linear: archived issues keep their place in the team archive and are restored "to edit them"; deleted issues sit in Recently deleted for a window and are then "permanently removed" — [Linear docs](https://linear.app/docs/delete-archive-issues)
- Airtable: linked-record behaviour on record deletion is not documented in the trash article; community threads describe link fields turning to text when the linked *field* (not record) is deleted, and advise re-linking by name — [Airtable support: Managing trash](https://support.airtable.com/docs/base-trash); [Airtable community](https://community.airtable.com/t5/base-design/can-i-repair-a-broken-linked-field/m-p/176963)
- AnyList: deleting from Recent items "will also remove them from the autocomplete suggestions", i.e. deletion reaches into derived data — [AnyList help: Recent items](https://help.anylist.com/articles/recent-items)
- Paprika: pantry items are "deleted immediately" (no trash), while recipes keep a trash; the help does not say what a recipe's ingredient shows when its pantry item is gone — [Paprika Mac help: Editing recipes](https://www.paprikaapp.com/help/v4/mac/editingrecipes/)

### Inferences
- Grocy is the only surveyed app whose hide state is designed around references: disabled products vanish from selection lists but recipes that already use them keep working and the journal stays queryable. That is the "show it where it is referenced, hide it where it would be chosen" pattern.
- No surveyed app displays a "not tracked" marker on a recipe line; the gap between "hidden from pickers" and "visible in a recipe" is left implicit. This is a design opening rather than an established convention.
- Trash windows (7 days Airtable, 30 days Notion, 14 or 30 days Linear) exist to make permanent deletion safe in multi-user tools; a single-owner ledger with an append-only history has less need for a timed trash and more need for a reversible hide.

### Gaps
- No source states how Grocy renders a disabled product inside an existing recipe (greyed, labelled, or unchanged); the changelog only says references are kept.
- Airtable's behaviour for a *record* that is deleted and later restored while linked from another table is not documented in the sources found.
- Notion's help does not describe how a relation property renders when its target page is in Trash.

## Key question 5: How are archived or deleted items listed again, searched, or restored?

### Takeaway
Every app with a non-destructive exit gives it a named place: Grocy's "Show disabled" filter on the master-data list and "Show all out of stock products" stock setting; Sortly's Trash under the folder tree (web only for restore); Notion's Trash at the bottom of the sidebar (30 days); Airtable's base-history Trash (7 days); Linear's team archives with a Recently deleted tab and a `#` restore shortcut; Things' Trash on Mac only; AnyList's Recent items screen behind a clock icon. Restore is a single action in all of them. Search inside an archived set is rarely documented; Grocy's filters and Linear's archive browser are the exceptions.

### Cited Findings
- Grocy: master-data filter msgid "Show disabled"; stock setting "Show all out of stock products" (v4.4.0, off by default); products master-data filter for currently out-of-stock products (v4.0.0) — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot); [Grocy changelog](https://grocy.info/changelog); [Grocy v4.0.0 release notes](https://newreleases.io/project/github/grocy/grocy/release/v4.0.0)
- Sortly: Trash is under Items in the left menu "under the folder tree", or at app.sortly.com/trash; items are listed most recently deleted first; they stay "until you restore it" and "cannot be permanently deleted"; "Restoring is web-only. Hover over the item or folder and select Restore." — [Sortly help](https://help.sortly.com/hc/en-us/articles/360009168491-Can-I-delete-or-restore-items-and-folders)
- Notion: "By default, pages stay in Trash for 30 days"; after that or after manual permanent deletion they are kept another 30 days by default, then "permanently deleted and no one can get it back, including workspace owners"; Trash is at the bottom of the sidebar; restore from inside the trashed page — [Notion help](https://www.notion.com/help/duplicate-delete-and-restore-content)
- Airtable: base trash covers "the tables, views, fields, extensions, and records" deleted in roughly the past seven days; restore via base history icon, Trash, Restore; a record's cell values are restored separately via record-level revision history — [Airtable support: Managing trash](https://support.airtable.com/docs/base-trash)
- Linear: `G` then `X` opens the archives; deleted issues are under a Recently deleted tab; select and press `#` to restore; docs say "stored in the archives for 30 days", while the 2021 changelog said "permanently deleted after 14 days" (sources conflict; the docs are newer) — [Linear docs](https://linear.app/docs/delete-archive-issues); [Linear changelog 2021-04-15](https://linear.app/changelog/2021-04-15-auto-archive-cycles-and-projects-and-deleting-issues)
- Linear 2020-02-11: the archive is browsable, "every single issue that you and your team have ever archived", and archived issues can be restored "using a dedicated 'Restore' button in the issue view, or via the 'Restore issue' command" — [Linear changelog 2020-02-11](https://linear.app/changelog/2020-02-11-issue-archive)
- Things 3: Trash exists on Mac only; on iOS the only recovery is shake immediately after deletion, or ⌘Z with an external keyboard — [Things support FAQ](https://culturedcode.com/things/support/articles/2967034/)
- AnyList: "tap the clock icon in the top bar" to see recent items; tap one to add it back to the list — [AnyList help: Recent items](https://help.anylist.com/articles/recent-items)
- Paprika: deleted recipes appear in a "Trash" category in the categories list; "Undo Delete" restores; "Empty Trash" purges — [Paprika Mac help: Editing recipes](https://www.paprikaapp.com/help/v4/mac/editingrecipes/)
- Todoist: "You'll always have access to all of your archived projects. You can unarchive them at any time to access past tasks, comments, and file uploads." — [Todoist help](https://www.todoist.com/help/articles/-TLTjNftLM)

### Inferences
- The consistent pattern is a filter or a named view, not a search mode: archived things are excluded from the default list and included by one toggle ("Show disabled", "Show all out of stock products", a Trash node). Search-within-archive is implied by the view, not advertised.
- Restore is always one verb (Restore, Undo Delete, Unarchive, `#`) from inside the archived view, never a re-creation flow.
- Sortly's web-only restore and Things' Mac-only trash show that phone-first apps often leave recovery to a bigger screen; for a phone-only owner that is a known failure mode.

### Gaps
- No source documents searching specifically within Grocy's disabled products beyond the filter toggle.
- Pantry Check, NoWaste and KitchenPal: no documentation on relisting or restoring finished or deleted items; Pantry Check's "Purchase History" is the only history surface named.

## Key question 6: Is there evidence that users do not find an archive affordance, or expect the word "delete"?

### Takeaway
The strongest primary evidence is Linear's own 2021 statement that most users treated Archive as a trash can, which led it to remove manual archive and add Delete. Grocy's delete dialog ("consider disabling it instead") is in-product evidence of the same pull toward Delete. Academic work (SOUPS 2018) shows people's model of deletion is UI-based ("if I press delete, it's gone") rather than data-aware. NN/g documents that swipe-hidden and context-menu-hidden actions have low discoverability. No controlled study on the word "Archive" versus "Delete" was found.

### Cited Findings
- Linear, 2021-04-15: "most users used the archive as a trash can for issues that they wanted to delete", so the manual archive option was removed and the archive became "something that Linear should manage for you while deleting issues is your own choice" — [Linear changelog 2021-04-15](https://linear.app/changelog/2021-04-15-auto-archive-cycles-and-projects-and-deleting-issues)
- Grocy's delete dialog redirects the user: "consider disabling it instead, if you want to keep that and just hide the product" — [grocy strings.pot](https://raw.githubusercontent.com/grocy/grocy/master/localization/strings.pot)
- Grocy issue #2398: an out-of-stock product disappearing from the stock overview "causes confusion about whether the product exists" (opened 2023-12-09; resolved by an opt-in setting in v4.4.0) — [grocy/grocy#2398](https://github.com/grocy/grocy/issues/2398)
- Murillo et al., SOUPS 2018, "'If I press delete, it's gone': User Understanding of Online Data Deletion and Expiration": 22 interviews and two expert focus groups; "we identified two major views on how online data deletion works: UI-Based and Backend-Aware", whose "main difference is on whether users think beyond the user interface or not" — [USENIX SOUPS 2018](https://www.usenix.org/conference/soups2018/presentation/murillo)
- Ramokapane et al., SOUPS 2017, "I feel stupid I can't delete...": 26 interviews; failed deletions traced to "missing information, incomplete mental models of cloud storage, and poorly designed deletion controls" — [USENIX SOUPS 2017](https://www.usenix.org/node/205149)
- NN/g on hidden gestures: "Burying key actions behind a contextual swipe prevents users from discovering them"; "Most users won't discover these actions" when several sit behind a swipe — [NN/g: Contextual swipe](https://www.nngroup.com/articles/contextual-swipe/)
- Apple HIG on the same risk: a context menu "is hidden by default, so people might not know it's there", hence "Always make context menu items available in the main interface, too." — [Apple HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)
- NN/g on gestures generally: gesture-heavy apps "have never been successful with the general mobile user because remembering gestures (and especially a lot of gestures) is hard" — [NN/g: iPhone X](https://www.nngroup.com/articles/iphone-x/)
- Anecdotal (vendor and forum, not research): a mail-cleanup vendor says its support questions come down to "archive versus delete" confusion, and users complain that archiving "does not clean up any space" — [Clean Email: Gmail archive vs delete](https://clean.email/archive-emails/gmail-archive-vs-delete); an Adobe community thread complains that archived files were merged into a "Deleted" section and became hard to find — [Adobe community](https://community.adobe.com/feature-requests-159/file-management-is-a-joke-where-is-my-archive-1486358)
- Pantry Check reviewer (anecdotal): "no 'undo' button for inventory or shopping lists" and accidental erasures from a slider placed next to the finished button — [App Store: Pantry Check](https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368)

### Inferences
- The behavioural evidence points one way: users reach for Delete to mean "get this out of my view", and products that offered only Archive either got misuse (Linear) or had to add a redirecting dialog (Grocy). A product that wants users to archive rather than delete should expect the user to look for the word Delete first, and should meet them there.
- Discoverability evidence favours putting the lifecycle word on the item page itself (a visible word or button) rather than solely behind a swipe or long-press, with the swipe as a shortcut.
- The SOUPS mental-model work suggests the label alone will not convey "history kept"; the UI must show the consequence (what stays, what goes) at the moment of action, as Grocy's dialog does.

### Gaps
- No controlled usability study comparing the labels Archive, Hide, Remove, Delete, or "Stop tracking" was found; the Archive-It usability deck surfaced by search is a project plan without findings.
- No published data on how often pantry-app users delete versus mark finished.
- The Gmail archive-versus-delete confusion is widely asserted by vendors and help desks but no primary research on it was found.
