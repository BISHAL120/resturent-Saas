# 12 — Finance and Accounting

## Target

Provide auditable restaurant financial visibility from order totals through payments, refunds, expenses, COGS, and estimated profit, with exports suitable for reconciliation and downstream accounting.

## Requirements

- Define and separate sales, revenue, collected payment, tax, service charge, tip, refund, cost, and profit concepts.
- Preserve immutable financial snapshots and append-only corrections.
- Reconcile order, payment provider, cash drawer, and refund activity by branch/business date.
- Restrict costs, profit, refunds, close, and exports by role and approval threshold.
- Clearly distinguish actual, estimated, and missing cost data.

## Financial definitions

- Gross item sales before discounts.
- Discounts allocated to lines/order.
- Net sales according to configured reporting definition.
- Tax collected by jurisdiction/category.
- Service charge and tip tracked separately.
- Payment collected by method/provider/status.
- Refunds and chargebacks linked to original payment/order.
- COGS from recipe cost snapshots or configured item cost.
- Gross profit estimate = net sales basis minus COGS under documented formula.
- Operating profit estimate additionally considers categorized expenses and labor when available.

## Ledgers and immutability

- Order financial snapshot is immutable after finalization; corrections use adjustments, voids, refunds, or replacement records.
- Payment/refund records are append-oriented and retain provider/manual reference.
- Cash movements include opening float, paid-in/out, sale, refund, safe drop, closing count, variance.
- All financial actions store business date, event time, branch timezone, currency, actor/source, reason, and audit correlation.
- Decimal/minor-unit money handling; never use binary floating point for authoritative totals.

## Finance capabilities

- Daily sales summary and shift/cash drawer close.
- Payment reconciliation against provider settlements and cash counts.
- Refund/void/discount/comp reports with reason and approver.
- Tax/service charge/tip reports.
- Expense entry with category, vendor, date, amount, tax, branch, attachment, approval status.
- COGS, waste, and inventory valuation inputs.
- Profit and loss summary clearly marking incomplete/estimated data.
- Downloadable CSV/XLSX/PDF as defined later; accounting integration export.

## Close workflow

1. Identify unresolved payments/orders and cash drawers.
2. Count cash and enter denominations/actual total.
3. Reconcile expected vs actual and provider totals.
4. Explain variances and obtain approval by threshold.
5. Lock the business day/period; later changes create adjustments and reopening audit.

## Permissions

- Separate permissions for view totals, view costs/profit, enter expense, issue refund, approve variance, close/reopen period, export.
- Enforce branch and organization scope.
- Sensitive amounts can be hidden in general operational dashboards.

## Routes/screens

- `/admin/finance/overview`
- `/admin/finance/sales`
- `/admin/finance/payments`
- `/admin/finance/refunds`
- `/admin/finance/cash-drawers`
- `/admin/finance/expenses`
- `/admin/finance/tax`
- `/admin/finance/profit-loss`
- `/admin/finance/reconciliation`

## Implementation plan

1. Approve financial definitions, chart/category mapping, business-date, tax, charge, and rounding rules.
2. Build immutable order/payment/refund ledger views and daily sales reconciliation.
3. Add cash drawers, expenses, approval thresholds, and period close/adjustment.
4. Integrate COGS/labor inputs and clearly labeled profit reporting.
5. Add accounting exports/integration with automated reconciliation fixtures.

## Acceptance criteria

- Financial summaries reconcile to included immutable order/payment/refund records.
- Refund cannot exceed refundable amount and requires reason/permission.
- Backdated adjustment updates the correct business period with an audit trail.
- Cash variance shows expected, counted, difference, explanation, and approver.
- Profit views disclose which costs are actual, estimated, or missing.
- Currency and branch/timezone are never ambiguous in screens or exports.
