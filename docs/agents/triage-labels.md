# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                                      |
| -------------------------- | -------------------- | ------------------------------------------------------------ |
| `needs-triage`             | `status: needs-assignment` | Maintainer needs to evaluate/assign this issue (auto-applied on new issues) |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information                     |
| `ready-for-agent`          | `status: accepted`   | Accepted, fully specified, ready for implementation/PR       |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation                                |
| `wontfix`                  | `wontfix`            | Will not be actioned                                         |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

The existing labels are kept to avoid duplicates:

- `status: needs-assignment` — auto-applied by `.github/workflows/issue-triage.yml` on new issues and removed when an issue is assigned; maps to the canonical `needs-triage` role. Do not create a duplicate `needs-triage` label.
- `status: accepted` — the repo's gate for issues ready for a PR (see `CONTRIBUTING.md`); maps to the canonical `ready-for-agent` role. Do not create a duplicate `ready-for-agent` label.
- `draft` — pre-draft working state ("Draft — wird spaeter ausgearbeitet"); it is not a triage role and is not mapped.
