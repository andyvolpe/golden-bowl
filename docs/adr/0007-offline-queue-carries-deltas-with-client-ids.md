# The offline write queue carries deltas only, and every adjustment has a client-generated id

Kitchen writes are optimistic and queued when the connection drops. A queued absolute "set
quantity to X" does not replay safely, and a retried queued entry could double-withdraw. So the
UI only ever emits deltas (a "set to X" gesture becomes a `correction` delta against the
last-known quantity at the moment of the tap), and every adjustment carries a client-generated
id that is unique in the ledger, so a replay is a no-op. The MCP `pantry_adjust` tool keeps its
absolute `qty` form because it is never offline. Decided 2026-12-02.
