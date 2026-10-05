# Taste — general preferences

## Workflow
- When reporting a UI/runtime error, wants the agent to actually open the app in a real browser (Playwright / browser automation) to reproduce it and confirm the fix there, not just reason from the code. Confidence: 0.7
- Expects exhaustive verification over the full set under test — e.g. signing in with *every* published demo credential, not just one — rather than spot-checking a representative sample. Confidence: 0.6
- Wants thorough, multi-dimensional code review delivered as a written report — explicitly covering bugs, security issues, and code quality (not just correctness), severity-prioritized, and willing to use a dedicated "senior code review" agent for it. Confidence: 0.65
- Treats code review as a means to an end: expects the agent to actually fix the bugs the review surfaces (and read the whole codebase first), not stop at a findings list. Confidence: 0.5
- Prefers automating repetitive manual steps into one-click conveniences (e.g. adding prefilled sign-in buttons for the demo credentials instead of copy-pasting them by hand), especially for demo/testing ergonomics. Confidence: 0.45
