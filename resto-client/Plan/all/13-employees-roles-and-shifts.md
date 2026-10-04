# 13 — Employees, Roles, Access, and Shifts

## Target

Give staff the least access needed for their jobs while supporting scheduling, attendance, assignment, performance context, and accountability.

## Requirements

- Give every staff member an individual server-verified identity and scoped access.
- Separate operational profile data from restricted HR/financial data.
- Support branch assignments, shifts, attendance corrections, and operational roles/stations.
- Revoke access immediately on offboarding or role change.
- Audit sensitive access and high-risk actions to an individual actor.

## Employee records

- Employee ID, name, verified contact, employment status/type, branch assignments, role assignments, start/end dates.
- Optional emergency contact and HR documents under restricted permissions and retention.
- Skills/stations, service zones, pay-rate reference or cost rate with finance/HR restrictions.
- Account status, last access, security events, active sessions.
- Do not expose private HR data in order/kitchen views.

## Access control

- Server-verified authentication and session.
- Role-based permissions with organization/branch/resource/action scope.
- Suggested roles: owner, administrator, branch manager, floor manager, server, cashier, kitchen manager, kitchen staff, inventory manager, finance, marketing, analyst.
- Permission examples: `orders.view`, `orders.transition`, `orders.void`, `payments.refund`, `finance.costs.view`, `menu.publish`, `customers.export`, `employees.manage`, `audit.view`.
- High-risk actions can require step-up authentication and/or approval.
- Role changes apply promptly to active sessions.

## Shifts and attendance

- Shift template, schedule, assigned employee/role/station/zone, planned times and breaks.
- Clock in/out with approved methods, branch context, corrections, and manager approval.
- Attendance status, lateness, absence, overtime, break compliance according to local policy.
- Shift notes and handover checklist.
- Availability/time-off can be later-stage functionality.

## Operational assignment

- Assign employee to table zone, kitchen station, cashier/drawer, service request, or order issue.
- Show only the identity needed to coordinate work.
- Track acknowledgement/completion for service metrics without turning metrics into opaque disciplinary decisions.

## Routes/screens

- `/admin/employees`
- `/admin/employees/[id]`
- `/admin/roles`
- `/admin/shifts`
- `/admin/attendance`
- `/admin/time-off`
- `/staff/me`

## Security and lifecycle

- Invitation expires and is bound to intended employee/contact.
- Offboarding revokes sessions and access immediately while retaining audit attribution.
- Shared accounts are prohibited; shared kitchen displays use device/session controls and individual action confirmation where needed.
- Audit login, permission/role changes, exports, financial actions, and sensitive record access.

## Implementation plan

1. Define role/permission matrix and branch/resource scope before protected UI work.
2. Implement staff identity, invitations, sessions, role changes, and offboarding.
3. Build employee directory and restricted detail fields.
4. Add scheduling, attendance, correction/approval, and operational assignments.
5. Run automated permission matrix and shared-device accountability tests.

## Acceptance criteria

- Hidden UI cannot be bypassed by direct API requests.
- Staff see only assigned branches and permitted customer/financial fields.
- Offboarded or deactivated employees lose access immediately.
- Shift/attendance corrections preserve original value, editor, reason, approval, and time.
- High-risk actions identify the individual actor even on shared operational devices.
- Permission tests cover every protected server operation and representative cross-branch denial.
