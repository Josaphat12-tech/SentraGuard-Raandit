# RBAC Permission Matrix

| Permission | Super Admin | IT Manager | CSO | Branch Manager | Compliance | Employee | Auditor |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| organizations:manage | ✓ | | | | | | |
| branches:manage | ✓ | | | | | | |
| users:manage | ✓ | ✓ | | | | | |
| emails:read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| emails:create | ✓ | ✓ | | | | | |
| detections:read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| detections:override | ✓ | | ✓ | | | | |
| quarantine:manage | ✓ | | ✓ | | | | |
| feedback:create | ✓ | | | | | ✓ | |
| feedback:review | ✓ | | ✓ | | ✓ | | |
| mlops:read | ✓ | | ✓ | | | | |
| mlops:train | ✓ | | ✓ | | | | |
| mlops:deploy | ✓ | | ✓ | | | | |
| integrations:manage | ✓ | ✓ | | | | | |
| audit:read | ✓ | ✓ | ✓ | | ✓ | | ✓ |
| rollout:manage | ✓ | | | | | | |
| training:manage | ✓ | | ✓ | | | | |
| policy:manage | ✓ | | | | ✓ | | |

Permissions are enforced at the API layer via `require_permission()` dependencies. The frontend hides navigation items based on the permissions array returned at login.
