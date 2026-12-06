// Kociemba two-phase solver for Rubik's Cube with branch-and-bound single-pass search
import { Cube, replayCheck, moveName } from './cube.ts';
import { getCoordinates, phase1Heuristic, phase2Heuristic } from './tables.ts';

const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const MOVES2_INDEX = new Int8Array(18).fill(-1);
for (let i = 0; i < MOVES2.length; i++) {
  MOVES2_INDEX[MOVES2[i]] = i;
}

const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) {
      for (let p = 0; p < 3; p++) {
        out.push(face * 3 + p);
      }
    }
  }
  return Int8Array.from(out);
});

const NEXT2 = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let i = 0; i < MOVES2.length; i++) {
    const m = MOVES2[i];
    const face = (m / 3) | 0;
    if (last === 6 || (face !== last && face !== last - 3)) {
      out.push(m);
    }
  }
  return Int8Array.from(out);
});

export { replayCheck, moveName };

class BudgetExceededError extends Error {}
class Phase2BudgetExceededError extends Error {}

export function solveCube(cube: Cube, tables: any, nodeBudget: number = 8000000): number[] & { nodes?: number } {
  if (cube.isSolved()) {
    const res: any = [];
    res.nodes = 0;
    return res;
  }

  const coords = getCoordinates(cube);
  const startTw = coords.twist;
  const startFl = coords.flip;
  const startSl = coords.slice;

  const budget = { nodes: 0, maxNodes: nodeBudget };
  let best: number | null = null;
  let bestSol: number[] | null = null;

  const runSearch = (maxD1: number, maxP2Cap: number) => {
    const p1Path: number[] = [];
    searchPhase1(
      startTw,
      startFl,
      startSl,
      0,
      maxD1,
      maxP2Cap,
      6,
      p1Path,
      tables,
      budget,
      cube,
      () => best,
      (total, sol) => {
        if (best === null || total < best) {
          best = total;
          bestSol = sol;
        }
      }
    );
  };

  try {
    // 1. Primary search: phase-1 max depth 12, phase-2 cap 12
    runSearch(12, 12);

    // 2. Fallback (only if bestSol is still null after primary search): phase-1 max depth 14, phase-2 cap 18
    if (bestSol === null) {
      runSearch(14, 18);
    }
  } catch (err) {
    if (!(err instanceof BudgetExceededError)) {
      throw err;
    }
  }

  const solution: any = bestSol ? bestSol.slice() : [];
  solution.nodes = budget.nodes;
  return solution;
}

// Phase-1 recursive depth-first search
function searchPhase1(
  tw: number,
  fl: number,
  sl: number,
  depth: number,
  maxD1: number,
  maxP2Cap: number,
  lastFace: number,
  path: number[],
  tables: any,
  budget: { nodes: number; maxNodes: number },
  startCube: Cube,
  getBest: () => number | null,
  onSolution: (total: number, sol: number[]) => void
): void {
  budget.nodes++;
  if (budget.nodes > budget.maxNodes) {
    throw new BudgetExceededError();
  }

  const h1 = phase1Heuristic(tw, fl, sl, tables);
  if (depth + h1 > maxD1) {
    return;
  }

  const currentBest = getBest();
  if (currentBest !== null && depth >= currentBest) {
    return;
  }

  // If in G1 (twist 0, flip 0, slice < 24)
  if (tw === 0 && fl === 0 && sl < 24) {
    const cap2 = currentBest === null ? maxP2Cap : Math.min(maxP2Cap, currentBest - depth - 1);
    if (cap2 >= 0) {
      const tempCube = startCube.clone().apply(path);
      const p2Coords = getCoordinates(tempCube);
      const h2 = phase2Heuristic(p2Coords.cornerPerm, p2Coords.edgePerm, p2Coords.slicePerm, tables);

      if (cap2 >= h2) {
        const p2Last = path.length === 0 ? 6 : (path[path.length - 1] / 3) | 0;
        const p2Path = searchPhase2(
          p2Coords.cornerPerm,
          p2Coords.edgePerm,
          p2Coords.slicePerm,
          h2,
          cap2,
          p2Last,
          tables,
          budget
        );

        if (p2Path) {
          const fullSol = path.concat(p2Path);
          const total = fullSol.length;
          if (replayCheck(startCube, fullSol)) {
            if (currentBest === null || total < currentBest) {
              onSolution(total, fullSol);
            }
          }
        }
      }
    }
  }

  // Recurse into allowed moves while depth < maxD1
  if (depth < maxD1) {
    const nextMoves = NEXT1[lastFace];
    for (let k = 0; k < nextMoves.length; k++) {
      const m = nextMoves[k];
      const face = (m / 3) | 0;

      const ntw = tables.twistMove[tw * 18 + m];
      const nfl = tables.flipMove[fl * 18 + m];
      const nsl = tables.sliceMove[sl * 18 + m];

      path.push(m);
      searchPhase1(
        ntw,
        nfl,
        nsl,
        depth + 1,
        maxD1,
        maxP2Cap,
        face,
        path,
        tables,
        budget,
        startCube,
        getBest,
        onSolution
      );
      path.pop();
    }
  }
}

// Phase 2 search function with internal iterative deepening and per-attempt node cap
function searchPhase2(
  cp: number,
  ep: number,
  sp: number,
  h2: number,
  maxDepth: number,
  lastFace: number,
  tables: any,
  budget: { nodes: number; maxNodes: number }
): number[] | null {
  let p2Nodes = 0;
  const addP2Node = () => {
    p2Nodes++;
    if (p2Nodes > 500000) {
      throw new Phase2BudgetExceededError();
    }
  };

  try {
    for (let d2 = h2; d2 <= maxDepth; d2++) {
      const p2Path: number[] = [];
      if (
        dfsPhase2Exact(
          cp,
          ep,
          sp,
          d2,
          lastFace,
          p2Path,
          tables,
          budget,
          addP2Node
        )
      ) {
        return p2Path;
      }
    }
  } catch (err) {
    if (err instanceof Phase2BudgetExceededError) {
      return null;
    }
    throw err;
  }
  return null;
}

// Phase 2 exact depth DFS
function dfsPhase2Exact(
  cp: number,
  ep: number,
  sp: number,
  depth: number,
  lastFace: number,
  path: number[],
  tables: any,
  budget: { nodes: number; maxNodes: number },
  addP2Node: () => void
): boolean {
  budget.nodes++;
  if (budget.nodes > budget.maxNodes) {
    throw new BudgetExceededError();
  }
  addP2Node();

  const h = phase2Heuristic(cp, ep, sp, tables);
  if (h > depth) return false;

  if (depth === 0) {
    return cp === 0 && ep === 0 && sp === 0;
  }

  const nextMoves = NEXT2[lastFace];
  for (let k = 0; k < nextMoves.length; k++) {
    const m = nextMoves[k];
    const face = (m / 3) | 0;
    const mIdx = MOVES2_INDEX[m];

    const ncp = tables.cornerPermMove[cp * 10 + mIdx];
    const nep = tables.edgePermMove[ep * 10 + mIdx];
    const nsp = tables.slicePermMove[sp * 10 + mIdx];

    path.push(m);
    if (
      dfsPhase2Exact(ncp, nep, nsp, depth - 1, face, path, tables, budget, addP2Node)
    ) {
      return true;
    }
    path.pop();
  }

  return false;
}
