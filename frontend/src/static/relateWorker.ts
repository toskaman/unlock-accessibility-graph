/// <reference lib="webworker" />
// Relate (WebAssembly) in a dedicated worker: the region graph exported from the Relate store is loaded into an
// in-memory Relate database, and the static demo re-derives reaches and journey legs here with the same Cypher
// statements the server runs (backend/unlock/network/service.py: Q_REACH_STEP, verify_legs).
import type { Graph } from "./engine";
import type { RelateCounts, RelateInfo, RelateQueryLog, RelateStatus } from "../types";

type Req = { id: number; op: "init"; base: string; region: string }
  | { id: number; op: "status" }
  | { id: number; op: "reach"; origin: string; usable: string[] }
  | { id: number; op: "legs"; legs: { from: string; to: string; board: string; alight: string; line: string }[] };

type RelateDbInstance = { execute(q: string, p?: string | null): string };
type RelateModule = {
  default: (opts: { module_or_path: string }) => Promise<unknown>;
  RelateDb: new () => RelateDbInstance;
};

let relateMod: Promise<RelateModule> | null = null;
let relateModBase: string | null = null;
let wasmLoaded = false;

let db: RelateDbInstance | null = null;
let ready: Promise<RelateInfo> | null = null;
let currentRegion: string | null = null;
let lastInit: RelateInfo | null = null;
let queryLog: RelateQueryLog[] = [];
let lastQueries: { reach: RelateQueryLog | null; legs: RelateQueryLog | null } = { reach: null, legs: null };

const Q_REACH_STEP = `UNWIND $frontier AS sid
MATCH (s:NStation {id: sid})-[:HAS_PLATFORM]->(x:NPlatform)-[e:LEG]->(y:NPlatform)<-[:HAS_PLATFORM]-(t:NStation)
WHERE (x.id + '|' + e.line) IN $usable AND (y.id + '|' + e.line) IN $usable
RETURN DISTINCT t.id AS id`;
const Q_LEGS = `UNWIND $legs AS l
MATCH (s1:NStation {id: l.from})-[:HAS_PLATFORM]->(x:NPlatform {id: l.board, boardable: true})
      -[e:LEG {line: l.line}]->(y:NPlatform {id: l.alight, boardable: true})<-[:HAS_PLATFORM]-(s2:NStation {id: l.to})
RETURN count(e) AS n`;

function exOn(target: RelateDbInstance, q: string, params?: unknown) {
  const r = JSON.parse(target.execute(q, params === undefined ? null : JSON.stringify(params)));
  if (r.error) throw new Error(r.error);
  return r;
}

function ex(q: string, params?: unknown) {
  if (!db) throw new Error("Relate database is not initialized");
  return exOn(db, q, params);
}

function loadRelate(base: string): Promise<RelateModule> {
  if (!relateMod || relateModBase !== base) {
    relateModBase = base;
    wasmLoaded = false;
    relateMod = (async () => {
      const relate: RelateModule = await import(/* @vite-ignore */ new URL(`${base}relate/relate.js`, self.location.origin).href);
      await relate.default({ module_or_path: new URL(`${base}relate/relate_bg.wasm`, self.location.origin).href });
      wasmLoaded = true;
      return relate;
    })().catch((e) => {
      relateMod = null;
      relateModBase = null;
      wasmLoaded = false;
      throw e;
    });
  }
  return relateMod;
}

function recordQuery(entry: RelateQueryLog) {
  lastQueries = { ...lastQueries, [entry.op]: entry };
  queryLog.push(entry);
  if (queryLog.length > 30) queryLog = queryLog.slice(-30);
}

function statusSnapshot(): RelateStatus {
  const queries = { Q_REACH_STEP, Q_LEGS };
  const last = { reach: lastQueries.reach, legs: lastQueries.legs };
  const recent = [...queryLog].reverse();
  return {
    region: currentRegion,
    info: lastInit ? { ...lastInit, queries, last, recent } : null,
    queries,
    last,
    recent,
  };
}

async function init(base: string, region: string): Promise<RelateInfo> {
  const t0 = performance.now();
  const wasCached = wasmLoaded && relateModBase === base;
  const relate = await loadRelate(base);
  const resp = await fetch(`${base}data/${region}/graph.json`);
  if (!resp.ok) throw new Error(`graph.json (${region}): HTTP ${resp.status}`);
  const g: Graph = await resp.json();
  const tLoad = performance.now();
  const nextDb = new relate.RelateDb();
  const run = (q: string, params?: unknown) => exOn(nextDb, q, params);
  const chunk = <T,>(a: T[], f: (c: T[]) => void) => { for (let i = 0; i < a.length; i += 2000) f(a.slice(i, i + 2000)); };
  run("CREATE CONSTRAINT nstation_id IF NOT EXISTS FOR (n:NStation) REQUIRE n.id IS UNIQUE");
  run("CREATE CONSTRAINT nplatform_id IF NOT EXISTS FOR (n:NPlatform) REQUIRE n.id IS UNIQUE");
  chunk(g.stations.map(([id, name]) => ({ id, name })), (rows) => run("UNWIND $rows AS r CREATE (:NStation {id: r.id, name: r.name})", { rows }));
  const boardable = new Set(g.points.map(([p]) => p));
  chunk(g.platforms.map(([id, name, st], i) => ({ id, name, station: g.stations[st][0], boardable: boardable.has(i) })),
    (rows) => run("UNWIND $rows AS r MATCH (s:NStation {id: r.station}) CREATE (s)-[:HAS_PLATFORM]->(:NPlatform {id: r.id, name: r.name, boardable: r.boardable})", { rows }));
  chunk(g.legs.map(([a, b, hops]) => ({ a: g.platforms[g.points[a][0]][0], b: g.platforms[g.points[b][0]][0], line: g.lines[g.points[a][1]][0], hops })),
    (rows) => run("UNWIND $rows AS r MATCH (a:NPlatform {id: r.a}) MATCH (b:NPlatform {id: r.b}) CREATE (a)-[:LEG {line: r.line, hops: r.hops}]->(b)", { rows }));
  const counts = run(`MATCH (s:NStation) WITH count(s) AS stations
    MATCH (p:NPlatform) WITH stations, count(p) AS platforms
    MATCH ()-[hp:HAS_PLATFORM]->() WITH stations, platforms, count(hp) AS has_platform
    MATCH ()-[e:LEG]->() RETURN stations, platforms, has_platform, count(e) AS legs`).rows[0] as RelateCounts;
  const v = run("CALL dbms.components() YIELD name, versions WHERE name = 'Relate' RETURN versions[0] AS version").rows[0];
  const tEnd = performance.now();
  const info: RelateInfo = {
    region,
    counts,
    version: v?.version || "unknown",
    engine_ms: Math.round(tLoad - t0),
    load_ms: Math.round(tEnd - tLoad),
    init_ms: Math.round(tEnd - t0),
    wasm_cached: wasCached,
    queries: { Q_REACH_STEP, Q_LEGS },
    last: { reach: null, legs: null },
    recent: [],
  };
  if (currentRegion === region) {
    db = nextDb;
    lastInit = info;
    queryLog = [];
    lastQueries = { reach: null, legs: null };
  }
  return info;
}

self.onmessage = async (ev: MessageEvent<Req>) => {
  const m = ev.data;
  try {
    if (m.op === "init") {
      if (!ready || currentRegion !== m.region) {
        const regionForInit = m.region;
        currentRegion = regionForInit;
        ready = init(m.base, regionForInit).catch((e) => {
          if (currentRegion === regionForInit) {
            ready = null;
            currentRegion = null;
            lastInit = null;
          }
          throw e;
        });
      }
      const res = await ready;
      self.postMessage({ id: m.id, ok: true, result: statusSnapshot().info ?? res });
      return;
    }
    if (m.op === "status") {
      if (ready) await ready;
      self.postMessage({ id: m.id, ok: true, result: statusSnapshot() });
      return;
    }
    await ready;
    if (m.op === "reach") {
      const t0 = performance.now();
      const seen = new Set([m.origin]);
      let frontier = [m.origin], rounds = 0;
      while (frontier.length) {
        const rows = ex(Q_REACH_STEP, { frontier, usable: m.usable }).rows as { id: string }[];
        rounds++;
        frontier = [...new Set(rows.map((r) => r.id))].filter((x) => !seen.has(x)).sort();
        frontier.forEach((x) => seen.add(x));
      }
      seen.delete(m.origin);
      const ms = Math.round(performance.now() - t0);
      recordQuery({ op: "reach", name: "Q_REACH_STEP", ms, rows: seen.size, rounds, at: new Date().toISOString() });
      self.postMessage({ id: m.id, ok: true, result: { stations: [...seen], rounds, ms } });
    } else if (m.op === "legs") {
      const t0 = performance.now();
      const n = m.legs.length ? (ex(Q_LEGS, { legs: m.legs }).rows[0]?.n ?? 0) : 0;
      const ms = Math.round((performance.now() - t0) * 10) / 10;
      if (m.legs.length) {
        recordQuery({ op: "legs", name: "Q_LEGS", ms, rows: n, at: new Date().toISOString() });
      }
      self.postMessage({ id: m.id, ok: true, result: { verified: n, ms } });
    }
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, error: String((e as Error)?.message || e) });
  }
};
