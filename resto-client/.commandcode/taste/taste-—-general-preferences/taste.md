# Taste — general preferences
- When reporting a UI/runtime error, wants the agent to actually open the app in a real browser (Playwright / browser automation) to reproduce it and confirm the fix there, not just reason from the code. Confidence: 0.7
- Expects exhaustive verification over the full set under test — e.g. signing in with *every* published demo credential, not just one — rather than spot-checking a representative sample. Confidence: 0.6
- Wants thorough, multi-dimensional code review delivered as a written report — explicitly covering bugs, security issues, and code quality (not just correctness), severity-prioritized, and willing to use a dedicated "senior code review" agent for it. Confidence: 0.65
- Treats code review as a means to an end: expects the agent to actually fix the bugs and issues the review surfaces (and read the whole codebase first), not stop at a findings list — the review→fix→commit sequence is the expected flow. Confidence: 0.65
- Do not commit code unless explicitly asked — running `git commit` unprompted is a mistake ("i don't asked you to commit the code"). Leave finished work uncommitted (or ask first), and offer undo/reset if commits were made without consent. Confidence: 0.9
- Wants to review the code and do the committing themselves — if commits were already made, undo them while keeping all work intact on disk (e.g. `git reset --mixed`), and only commit once the user reviews and explicitly authorizes it. Confidence: 0.85
- Wants work committed as multiple small, logical commits grouped by feature/functionality (not one big catch-all commit) — but only when committing is actually requested; asked to "commit the store 7 as it was before," preserving the earlier logical grouping. Confidence: 0.75
- Prefers automating repetitive manual steps into one-click conveniences (e.g. adding prefilled sign-in buttons for the demo credentials instead of copy-pasting them by hand), especially for demo/testing ergonomics. Confidence: 0.45
- Wants the agent to produce a written plan first and then execute against it ("first create a plan and then start the execution"), rather than diving straight into code. Confidence: 0.8
- For UI/front-end work, prefers building against mock/fake data with no backend ("no need to build any backend") — front-end-first, phased development. Confidence: 0.7
- Prefers a component-based architecture (small composable components) over large monolithic files. Confidence: 0.55
- Wants the project's existing shared UI primitives reused consistently (e.g. using the shadcn `@/components/ui/dialog.tsx` for *all* dialogs/popups) instead of hand-rolled one-off implementations. Confidence: 0.7
- Cares about following a proper, conventional folder/file structure and organization. Confidence: 0.5
- Prefers new designs to be added as separate, self-contained variants that leave the existing design intact (anticipating more design/layout variants later), rather than overwriting the current UI. Confidence: 0.5
- Wants deep-dive codebase/system documentation written as a comprehensive repo markdown file (e.g. `architecture.md`) — full folder structure, patterns/helper-function conventions, backend flows with diagrams, and a closing improvement-suggestions section — rather than just an explanation in chat. Confidence: 0.55
 overwriting the current UI. Confidence: 0.5
