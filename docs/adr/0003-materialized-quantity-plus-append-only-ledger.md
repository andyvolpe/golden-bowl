# Pantry quantity is materialised, with an append-only adjustment ledger behind it

A pantry item's quantity could be a plain column, or a sum over history. We keep both: the
current quantity is stored on the item, and every change inserts an adjustment row in the same
transaction, never updated or deleted. The failure mode that kills a pantry app is the owner
losing trust in the numbers; the ledger makes "why is my flour at 300 g" answerable, a bad
change undoable, and a Claude-initiated change attributable by its source. Materialising the
quantity keeps cook mode from waiting on an aggregate. See docs/ARCHITECTURE.md, section 4.
