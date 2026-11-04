# Workforce

## Purpose

Employee **records** (HR): name, contact, role title, employment type, hourly
rate and status. Panel access remains in `Member.roles` — the two are
deliberately separate.

## Rules

1. Tenant-scoped; list ordered by hire date then name.
2. `roleTitle` is free text ("Head Waiter", "Grill Chef"); it does not grant access.
3. `hourlyRateMinor` is integer minor units per hour.
4. Create/update/delete write audit rows in the same transaction.
5. Deleting an employee removes only the HR record; it never touches the member
   account or its access.

## Screen

`/admin/employees` (`components/admin/employees-live.tsx`) lists HR records,
adds employees through a dialog, toggles active status and deletes with
confirmation. Access remains untouched by these actions.

## Endpoints

`GET`/`POST /api/v1/admin/employees`,
`PATCH`/`DELETE /api/v1/admin/employees/[employeeId]`.

See [admin API](../api/admin.md).