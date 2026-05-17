# Trial feedback storage

This directory stores friend-trial feedback in four stages:

- `raw/`: original tester feedback, screenshots references, copied log references
- `triaged/`: classified and structured analysis
- `accepted/`: actionable items worth engineering follow-up
- `rejected/`: closed items with explicit reasons

Suggested naming:

- raw: `YYYY-MM-DD_<tester>_<slug>.md`
- triaged: `YYYY-MM-DD_<id>.md`
- accepted: `YYYY-MM-DD_<id>.md`
- rejected: `YYYY-MM-DD_<id>.md`
