# Taste — design / UI

- Prefers off-white / tinted near-white page backgrounds over pure white for content surfaces (e.g. #f5f5f5-ish shades, subtle color-tinted near-white like oklch ~0.968). Explicitly rejects "pure white" canvases. Confidence: 0.6
- Likes elevated panels with soft "floating" drop shadows (subtle lift + wider ambient blur) to visually separate surfaces like sidebars. Confidence: 0.4
- Uses Mobbin (via MCP) as a source of design inspiration when building new UI screens. Confidence: 0.5
- When requesting new UI, wants it closely modeled on a specific real-world consumer app's UI/UX (e.g. "design the dashboard similar to the Swiggy app") — grounded in that app's actual design language and interaction patterns, not an invented look. Confidence: 0.55
- Comfortable scoping a visual reskin to just the target area (e.g. a waiter-only orange theme via scoped tokens) while leaving the rest of the app's existing theme intact, rather than recoloring the whole app. Confidence: 0.4
- Expects dialogs/popovers/sheets to be positioned correctly (centered/floating with even margins on larger viewports, full-width bottom sheet on small ones) — not pinned to a screen edge — and flags positioning bugs across both mobile and tablet. Confidence: 0.45
