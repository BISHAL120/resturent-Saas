# 10 — Admin Dashboard and Analytics

## Target

Give each authorized role a clear current-state command center and trustworthy trend analysis without mixing incompatible metrics or exposing data outside scope.

## Requirements

- Separate live operational state from historical analytics while keeping drill-down consistent.
- Publish governed metric definitions and display scope, timezone, currency, and freshness.
- Enforce role/branch/field scope on queries and exports.
- Reconcile aggregates to source records and label estimates.
- Alert on actionable exceptions without overwhelming staff.

## Live overview

- Open tables, active sessions, new/in-progress/late orders.
- Unacknowledged service requests and operational alerts.
- Current-day orders, gross/net sales, payments, refunds, average order value.
- Top/sold-out/low-stock items.
- Current staffing and relevant attendance exceptions.
- Data freshness, branch selector, timezone, and last update are visible.

## Analytical areas

- Sales: gross/net sales, orders, AOV, item/category/channel/daypart trends.
- Operations: acceptance/prep/serve times, delayed orders, table turnover, request SLA.
- Customer: new/returning, visit frequency, account claim, retention cohorts, loyalty/offer use.
- Menu: views, conversion, attach rate, modifiers, no-result searches, stockout demand.
- Finance: payment mix, discount/refund/void/tax/service/tip, COGS and margin estimates.
- Workforce: labor hours/cost, sales per labor hour, scheduling variance where authorized.
- Acquisition: QR/NFC entry point, direct, search, social, and campaign conversion under consent rules.

## Metric governance

- Maintain a metric dictionary with name, definition, formula, source, grain, timezone, exclusions, owner, and version.
- Distinguish gross sales, net sales, collected payments, and recognized revenue.
- Dashboard totals must drill down to source records and reconcile with reports.
- Use order/business date based on branch policy and preserve both event timestamp and business date.
- Late-arriving events and refunds update relevant periods predictably.
- Estimates such as profit or customer lifetime value are visibly labeled.

## Filters and exports

- Branch, date/business date, channel, order mode, item/category, customer segment, payment method, employee where permitted.
- Comparison to previous period and optionally same period last year.
- Shareable saved views use permission-checked server filters.
- Exports honor all current filters and permissions and include all matching records, not only the visible page.
- Large exports run as background jobs with expiry and audit.

## Routes/screens

- `/admin`
- `/admin/analytics/sales`
- `/admin/analytics/operations`
- `/admin/analytics/customers`
- `/admin/analytics/menu`
- `/admin/analytics/acquisition`
- `/admin/reports`
- `/admin/reports/exports`

## Alerts

- Configurable threshold, scope, cooldown, audience, schedule, delivery channels, acknowledgement.
- Examples: order unaccepted, prep overdue, payment mismatch, unusual refunds, stock low, entry point failing.
- Avoid noisy duplicate alerts; group related occurrences.

## Implementation plan

1. Approve metric dictionary and source-of-truth queries for Release 1 KPIs.
2. Build role-aware live overview using operational projections.
3. Add historical aggregates, filters, comparisons, and drill-down reconciliation.
4. Add permission-safe background exports and saved views.
5. Add actionable alerts, freshness monitoring, and metric regression tests.

## Acceptance criteria

- KPI values identify branch, date range, timezone, currency, freshness, and definition.
- Order-level drill-down reconciles exactly to displayed totals under the same definition.
- Unauthorized roles cannot query hidden metrics by calling APIs directly.
- Exports match filters and contain no out-of-scope fields or rows.
- Real-time cards show stale/reconnecting status rather than silently freezing.
- Changing branch/date cannot retain mismatched old totals under new labels.
