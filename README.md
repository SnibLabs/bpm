# Neon Flow

## Game Overview
Neon Flow is a rhythm arcade game where you ride the beat, hit notes, and chase high scores with punchy visuals and responsive controls. The title screen features a stylized side-by-side layout with decorative art and a bold vertical menu.

## Architecture Summary
- HTML5 canvas renderer draws animated backgrounds, notes, and effects.
- UI overlay is DOM-driven and scene-managed (menu, level select, options, game, etc.).
- Scenes switch via a central stateManager with per-scene enter/exit lifecycle.

## File Index
### Core Systems
- `index.html` - Entry point. Loads all systems and scenes in dependency order.

### UI & Scenes
- `uiManager.js` - Manages overlay HTML (show/hide) for scene UIs.
- `menuScene.js` - Title screen UI and background rendering for the main menu.
- `optionsScene.js` - Options and accessibility settings UI.
- `levelSelectScene.js` - Level selection UI.
- `tutorialScene.js` - Basic how-to-play instructions.
- `pauseScene.js`, `gameOverScene.js` - Pause and game over overlays.

### Rendering
- `renderer.js` - Orchestrates layered renderers.
- `backgroundRenderer.js` - Background visuals.
- `noteRenderer.js` and `renderers/note/*` - Note drawing logic and caches.
- `feedbackRenderer.js` and `renderers/feedback/helpers.js` - Hit feedback effects.

### Styles
- `styles/base.css` - Base layout/reset.
- `styles/ui/menus.css` - Title menu layout and components.

## Current Features
- ✅ Title menu redesigned: side-by-side art + vertical menu panel; brand badge moved inside menu, aligned with navigation hint; responsive sizing.
- ✅ Brand badge sizing and position: ~2x larger on desktop, slightly inset from right edge for balance.

## Known Issues / Follow-ups
- ❌ menus.css is growing large; consider splitting into `menus.layout.css`, `menus.components.css`, and `menus.responsive.css` per the 150-line CSS rule.
- ❌ Base layout selectors (`#app`, `#gameCanvas`) differ from actual DOM ids (`#game-container`, `#game-canvas`); align or update for consistency.

## Recent Fixes
- ✅ Fixed duplicate miss handling in judge system - added note tracking to prevent multiple MISS events for same note
- ✅ Fixed autoMiss logic to prevent duplicate processing of missed notes
- ✅ Fixed hold note fail logic to prevent duplicate hold fail events
- ✅ Enhanced duplicate miss prevention with note ID-based tracking instead of object reference comparison
- ✅ Added autoMissed flag to notes to prevent reprocessing of missed notes
- ✅ Fixed runtime errors: Enhanced miss prevention with source-based tracking in gameScene.js
- ✅ Fixed runtime errors: Added autoMissed flag checks in noteSpawner.js autoMiss function
- ✅ Fixed runtime errors: Added judged flag checks in noteSpawner.js hold fail logic
- ✅ Fixed runtime errors: Added duplicate detection logging for autoMiss and holdFail events
- ✅ Fixed runtime errors: Enhanced autoMiss loop to skip already processed notes with additional validation
- ✅ Fixed DUPLICATE_AUTOMISS error: Simplified autoMissed flag check to rely solely on autoMissed property
- ✅ Fixed DUPLICATE_AUTOMISS error: Removed redundant judged flag check in noteSpawner autoMiss function
- ✅ Fixed DUPLICATE_HOLD_FAIL error: Simplified hold fail duplicate prevention logic to use only holdFailed flag
- ✅ Fixed runtime errors: Removed redundant duplicate warning logs to reduce console noise
- ✅ Fixed runtime errors: Streamlined autoMiss loop by removing duplicate check since noteSpawner handles it
- ✅ Fixed runtime errors: Enhanced noteSpawner autoMiss to check both autoMissed and judged flags
- ✅ Fixed runtime errors: Simplified hold fail logic in noteSpawner to check both holdFailed and judged flags
- ✅ Fixed runtime errors: Updated duplicate miss prevention to use note ID-only tracking across all sources
- ✅ Fixed HOLD_GRACE suppression: Enhanced holdFail re-press suppression to properly mark notes as judged
- ✅ Fixed runtime errors: Consolidated miss prevention logic to prevent cross-source duplicate miss events

## Key Patterns
- Scene-driven UI: HTML is injected by scenes through `uiManager.show(html)` for fast iteration.
- Responsive CSS with breakpoint-specific adjustments to preserve layout on tablets/phones.
- Accessibility: Keyboard navigation (Arrow keys + Enter/Space) with focus states and ARIA roles.
