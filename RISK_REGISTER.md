# Risk register

| Risk | Likelihood | Impact | Mitigation / status |
|---|---|---|---|
| Judges read "blocked" as proven inaccessibility | M | H | Methodology + UI copy say "no modeled step-free route"; evidence panel lists unknowns |
| Text-derived lift edges are wrong for some stations | M | M | Every edge labelled; unmatched tokens never linked (60 logged); spot-check top stations before video |
| Relate 1.0.x API change before judging | L | H | Pinned `relate-db==1.0.2`; integration tests catch breakage |
| Windows install untested | L | H | **Resolved (10 Dec 2026):** validated natively on Windows 10 (Python 3.14.4 in v0.2.0/v0.6.0 and re-tested on Python 3.12 in v0.10.2 / `v1.0.0-submission`); all 116 pytest pass + `tsc --noEmit` & `vite build` green |
| Basemap tiles unavailable during judging | L | L | Blank-style fallback; stations still plotted |
| ODbL / Licence Mobilités compliance of redistributed derived data | L | M | `data/LICENSE-DATA.md`; raw files not redistributed; entrant to confirm GTFS terms |
| Live status changes make demo numbers differ from video | H | L | Demo uses committed snapshot; `fetch` documented as optional refresh; code frozen at `v1.0.0-submission` while `live-demo` bot refreshes snapshots every 3 h |
| Only SNCF stations (no RATP) limits usefulness | L | M | **Resolved (v0.6.0 → 10 Dec 2026):** IDFM `etat-des-ascenseurs` integrated with per-station RATP lift graphs and night-shutdown handling (tracking 38 RATP lifts out / 8 unknown alongside 22 SNCF out / 9 unknown on 10 Dec 2026) |
| Single-writer lease blocks re-import while server runs | M | L | Documented; startup failure releases the lease |
| Large stations' cross-sections become wide | M | L | Horizontal scroll, min-width scaling |
