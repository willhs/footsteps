---
id: task-0051-findings
type: note
purpose: "How the split claims check was shown to pass and fail the same claims as before, on 30 December 2026, and what changed in its messages"
tags: ["claims", "refactor", "verification"]
---

# The split claims check passes and fails what it did before

`footstep-generator/claims_check.py` is now the command and a `CHECKS` table; each check is a module in
`claim_checks/`. The command before the split (commit `a6fed6e`) and after it were run side by side.

| Comparison | What was compared | Result |
|---|---|---|
| The real repository | exit code, counts per rule, each rule, file and entry | same: exit 0, 216 claims, 7 findings |
| 23 broken claims, at least one per check, written into a copy of each tree | exit code, every finding, those over the record, or the error up to `Fix:` | same in all 23, each one caught |
| Every 8th of 13,594 mechanical mutations of the fact files' fields (two such slices) | claims read, each finding, those over the record, or the kind and text of the error | same in all 3,400: 1,687 pass, 428 fail, 1,285 cannot be read |

What differs, on purpose:

- Messages say what is missing and what a valid fix looks like, in the file's own field names and coordinate order.
- A file that cannot be read into claims prints one `FAILED:` line instead of a traceback, and still exits 1.
- Findings print grouped by check.

The comparison script was a one-off and is not committed: it needs both versions of the checker side by side.
