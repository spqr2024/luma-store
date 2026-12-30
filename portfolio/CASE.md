# Luma Store · When two shoppers want the last chair

A furniture studio sells the same design in several finishes. A customer needs to know whether the selected chair is available. The operator needs to explain what happened when a payment arrived late or a page lost its connection.

![Live inventory demonstration](live.jpg)

## Design decision

A bag indicates intent. Checkout holds all requested units for 15 minutes in one database transaction. A decline allows another attempt. A late charge goes to a separate review queue. The order retains the name, finish and agreed price even if the item disappears from the catalogue.

## Evidence

In a local PostgreSQL test, 100 concurrent checkout calls competed for one chair. One obtained a hold and 99 received stock conflicts. Browser tests deliberately dropped two successful responses. The customer recovered their order and the operator recovered a stock receipt without duplicating the adjustment. These are controlled tests using generated records.

## Show the work

1. Open Live demo, reserve with A and try B. Advance time, reserve with B, send A's late payment and resolve it. B still owns the reservation.
2. Watch the [90-second walkthrough](luma.mp4) for a $350 order through fulfilment.
3. Inspect the [manager dashboard](overview.jpg) and [order desk](manager.jpg).

**Role** · Independent design, implementation and testing across the storefront, Node API, PostgreSQL and manager tools.

**Client services** · Catalogue and variant selection, checkout recovery, reservation logic, inventory reconciliation, operations dashboards.

This portfolio study uses fictional products, AI-generated imagery and simulated payments. It makes no client or revenue claims.
