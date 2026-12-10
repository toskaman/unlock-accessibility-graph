# Internal judge simulation — 17 Nov 2026 baseline & 10 Dec 2026 final status

Internal audit to find and close weaknesses — **not** a prediction of the jury score. Official judging criteria and
weights: **30 Relate / 25 Functionality / 20 Usefulness / 15 Documentation / 10 Creativity**, plus the **24 Nov** rule
update (logo kept intact) and **27 Nov** rule update (API keys must not be shown/exposed in demos).

## Status update — 10 Dec 2026 (06:53 UTC, tag `v1.0.0-submission`)
Every gap flagged in the 17 Nov (v0.5.0) audit below has been closed before submission:
- **RATP lift status & 12 mainland regions:** IDFM `etat-des-ascenseurs` integrated with per-station RATP lift graphs
  and night-shutdown handling; extended to all 12 mainland regions (**261,235** published · **237,901** confirmed ·
  **255,380** possible on 10 Dec 2026). In Île-de-France: **252,556** published · **231,883** confirmed · **247,556**
  possible (**88,139** feed-confirmed), **30** stations affected (**22** SNCF lifts out / **9** unknown; **38** RATP
  lifts out / **8** unknown).
- **PRIM freeze & real 24-day history:** PRIM lift messages (`356` lifts, `1,044` messages) remain frozen since
  `2026-10-09T09:53:34` (**62 days** / 61.9 d as of `2026-12-10T06:49:58+00:00`, while non-lift messages updated
  `2026-12-10T07:45:54`), hiding **130,474** step-free journeys; **594** real regional observations accumulated over
  ~24 days (17 Nov – 10 Dec 2026: **55** IDF, **49** SNCF lift, **58** PRIM freshness).
- **Video & Devpost published:** Final narrated video published at https://youtu.be/OsuD9rlQek4; Devpost submission
  already published.
- **Zero API keys & Inspect Relate (WASM):** Static GitHub Pages demo runs Relate in WebAssembly with an **Inspect
  Relate (WASM)** button/modal and requires zero API keys; local setup runs offline in 2 commands; code frozen at
  `v1.0.0-submission` (only the `live-demo` bot updates snapshots every 3 hours during judging).
- **Windows 10 & test suite:** Re-tested natively on Windows 10 in `0.10.2` (Python 3.12): **116 pytest** green +
  `tsc --noEmit` & `vite build` green + 14 Playwright e2e.
- **Rule compliance:** Official weights (**30 Relate / 25 Functionality / 20 Usefulness / 15 Documentation / 10
  Creativity**), 24 Nov logo-intact rule, and 27 Nov no-API-keys-exposed-in-demo rule all verified.

---

## Historical internal audit (17 Nov 2026, after v0.5.0)

## Judge A — product & impact
- **Award:** the first screen answers a question nobody can answer today — *how many step-free journeys does
  Île-de-France really have right now?* — and the journey check speaks to riders directly.
- **Most memorable:** "the outage feed hasn't moved for 38 days; its stale messages hide 96,340 journeys" — a finding
  an operator can act on tomorrow (draft note to PRIM included).
- **Reject:** RATP status only from that same frozen feed; journeys are station pairs, not people.
- **Fix next:** RATP inventory via `etat-des-ascenseurs`; ridership weights if a licensed source exists.

## Judge B — Relate expert
- **Award:** two layers in one store joined by graph structure (`IS_ZONE`, `MATCHES_LIFT`); provenance on every
  derived edge; per-leg Cypher re-checks and geometry from the `NEXT` chain; the station layer still answers with
  `ACYCLIC` QPP traversals and in-Cypher cross-checks.
- **Answered in v0.4.0:** region reach is computed in Python *and* re-derived in Cypher (BFS rounds over
  `HAS_PLATFORM`/`LEG`) — all 519 origins × 3 views agree (`docs/research/region_crosscheck.json`).
- **Reject:** the exact all-pairs count itself is not one Cypher query (path patterns took minutes per pair, D16).

## Judge C — competition & demo
- **Award:** theme fit (connected context makes agents reliable): MCP `check_journey`/`region_overview` on a
  read-only store; independent check of the matching with the bug it found and fixed; runs offline from committed
  snapshots.
- **Reject:** video still shows v0.2.0 until the entrant re-records; small evaluations.
- **Missing:** v0.3.0 video; Devpost form.

## Official rubric — Devpost weights (30 / 25 / 20 / 15 / 10)

Historical v0.5.0 internal baseline (17 Nov 2026) and final pre-submission status as of **10 Dec 2026**:

| Criterion (official weight) | v0.5.0 baseline (17 Nov) | 10 Dec 2026 evidence & closed gaps |
|---|---|---|
| **Relate (30)** | 9.5 / 10 (28.5) | Embedded single-file `.rl` store + Relate WASM in-browser (`Inspect Relate (WASM)` modal), QPP `ACYCLIC` traversals, exhaustive Cypher re-derivation, MCP read-only tools + shared `:FieldReport` memory |
| **Functionality (25)** | 8.7 / 10 (21.8) | All 12 mainland regions, RATP `etat-des-ascenseurs` + night-shutdown rule, 594 history observations over ~24 days, 116 pytest (incl. Windows 10 Python 3.12), `tsc --noEmit` & `vite build` green, 14 Playwright e2e |
| **Usefulness (20)** | 8 / 10 (16.0) | Actionable 62-day PRIM freeze finding (`130,474` hidden journeys), rider trip alerts, daily maintenance bulletin, EN/FR + WCAG 2.1 AA / FALC accessibility |
| **Documentation (15)** | 9 / 10 (13.5) | Published Devpost page, published video (https://youtu.be/OsuD9rlQek4), "Zero API keys needed for judges" setup, `v1.0.0-submission` freeze tag, full methodology & AI disclosure |
| **Creativity (10)** | 9 / 10 (9.0) | Network-scale journeys + live feed cross-check + in-station topology + shared two-agent graph memory in one Relate store |

*(Historical v0.5.0 internal baseline was 88.8 / 100 on 17 Nov 2026 before RATP lift status, all 12 mainland regions,
24 days of history, Inspect Relate (WASM), Windows 10 re-test, published video and published Devpost page. This is an
internal audit, not a jury prediction.)*
