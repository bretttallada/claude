# Lit Glass: handoff for a fresh chat

Artifact: https://claude.ai/artifact/7AeCtnyaLbmuvPs9wYNGb5 (slug 31ef744e-267a-4121-81fb-ea7b99939dcc, design-system type, private).

## Rules from the owner (still in force)
- Sample data is made up only. Never call Dataverse (read-only if ever needed; charts demos never connect).
- No coloured glow or drop shadow outside the glass. Lights/backgrounds static. Pointer light off by default.
- Text never blurs or scales; contrast >= 4.5:1. Squircle is the default shape. No checkboxes on option sets. One tap acts on touch.
- Demo backdrops are never what an app uses (.lg-stage.is-app).
- Tell the user you "created or updated" the artifact, never "published".
- Keep it cheap: one stage at a time, quick checks only (dt_quick-style), no full 290-test suite.

## Done and live in the artifact (as of the Polish update)
Infinite scroll; move menu + drag reorder; due-date columns with a chosen Complete column; email view with Reply/Reply all/Forward; Comments; left-edge scroll clipping; first column pins and shrinks at all widths; group expand/collapse keeps header still; sub-item checkboxes; tooltips hidden while menus are open; Copy JSON; first smooth-rendering pass.

## Queue, in order (see QUEUE.md and workflow-script.js for the full stage prompts)
1. Smooth rendering deep pass (running in the original chat when this was written) + whole-app safeguards (GPU budget, auto-fallback, Effects quality setting, ?lit-perf=1 HUD).
2. Card view for DataTable (Material-style cards) + board lanes keep a min width and scroll sideways.
3. Charts and KPIs first pass (Slab KPI, bar/line/donut, widget frame, data-source dialog with a demo adapter). Plan: research/charts-plan.md.
4. BoardGrid parity part 1 and part 2 (boardgrid/PARITY_SETTINGS.md lists 191 settings: 90 done, 41 partial, 60 missing).
5. App-wide settings (LitGlass.app(), root attributes, Settings page panel, AppSettings card).

## How the code is laid out
- src/core.js + src/core.css (engine, settings), src/_src/{inputs,overlays,pickers,data}.{js,css}. build.sh joins them into project/components/bundle.{js,css}.
- Shipped file layout in the artifact: project/components/bundle.js, bundle.css, <Comp>/preview.html + README.md, tokens.json, design-system.json (publish the index last with a new lastChange).
- mkh2.py builds a test page for one component. Tests use Playwright with absolute file:// paths.
- NOTE: paths inside build.sh point at the original container's scratchpad; edit F= at the top to the new location.

## Caution: do not run stages in parallel
Every stage edits the same data.js / data.css / core.js and rebuilds one bundle, so parallel chats would overwrite each other. Run them one after another, each in its own fresh chat, starting from the latest src copy plus the artifact.

---
## Update (latest)
- Live artifact version: 1797742083-34a4 (slug 31ef744e-267a-4121-81fb-ea7b99939dcc). Includes BoardGrid part 1 and the scroll-driven left-edge clip (scrollCut in data.js).
- Left-edge fix verified only by one 640px screenshot (first group). Still check header row and a second group.
- BoardGrid part 2 NOT finished: its agent was killed by a container restart, then the workflow was stopped. Part 2 code written so far is in the scratchpad `final/src`. Resume with:
  Workflow({scriptPath:'/root/.claude/projects/-home-user-claude/d48047eb-696a-5d52-a7e2-2a3fd2c90707/workflows/scripts/datatable-merge-and-queue-wf_e3a67dd4-e35.js', resumeFromRunId:'wf_e3a67dd4-e35'})
  (scratchpad may be gone in a new session; if so restart part 2 from litglass-work/src and boardgrid/PARITY_SETTINGS.md).
- Queued after part 2: UI fixes (right-justified "…" column menu; card-style group headers in grouped Cards view), then app-wide settings, then smooth-rendering/perf safeguards.
- Rules: never run dt_test.js (use dt_quick.js, 63 tests); one stage at a time; say "created or updated", not "published"; no commits/PRs unless asked.
