---
name: add-rule
description: Add or change a zoning or building-control rule value. Use whenever a rule number, threshold or condition enters the code.
---

# Add a rule

1. Find the rule in `docs/rules-table.md`. If it isn't there, or its status is UNVERIFIED or NOT FOUND, stop and ask Taj. Never use a remembered or "typical" value.
2. Add it to `src/rules/zone-*.json` with: `id`, `value`, `unit`, `appliesTo`, `source` (document Thai + English), `clause`, `date`, `url`, `status`.
3. Write a test that reads the value from the JSON and checks the behaviour it drives (e.g. the envelope shrinks by the setback).
4. Make sure the check that uses it returns the `source` and `clause`, so the UI can link to it.
5. If the law is ambiguous, record the decision under "Decisions" in `docs/rules-table.md` with what each source says.
