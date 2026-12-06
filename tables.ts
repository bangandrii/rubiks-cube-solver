// Kociemba coordinates, move tables, and pruning tables for Rubik's Cube solver
import { Cube, BASIC } from './cube.ts';

const factorial = (n: number): number => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

const Cnk = (n: number, k: number): number => {
  if (n < k || k < 0) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
};

const twistCoord = {
  get(cube: Cube): number {
    let v = 0;
    for (let i = 0; i <= 6; i++) {
      v = 3 * v + cube.co[i];
    }
    return v;
  },
  set(cube: Cube, twist: number): Cube {
    let parity = 0;
    for (let i = 6; i >= 0; i--) {
      const ori = twist % 3;
      twist = (twist / 3) | 0;
      cube.co[i] = ori;
      parity += ori;
    }
    cube.co[7] = (3 - (parity % 3)) % 3;
    return cube;
  },
};

const flipCoord = {
  get(cube: Cube): number {
    let v = 0;
    for (let i = 0; i <= 10; i++) {
      v = 2 * v + cube.eo[i];
    }
    return v;
  },
  set(cube: Cube, flip: number): Cube {
    let parity = 0;
    for (let i = 10; i >= 0; i--) {
      const ori = flip % 2;
      flip = (flip / 2) | 0;
      cube.eo[i] = ori;
      parity += ori;
    }
    cube.eo[11] = (2 - (parity % 2)) % 2;
    return cube;
  },
};

const sliceCoord = {
  get(cube: Cube): number {
    let a = 0;
    let x = 0;
    const our = [-1, -1, -1, -1];
    for (let j = 11; j >= 0; j--) {
      if (8 <= cube.ep[j] && cube.ep[j] <= 11) {
        a += Cnk(11 - j, x + 1);
        our[3 - x] = cube.ep[j];
        x++;
      }
    }
    let b = 0;
    for (let j = 3; j >= 0; j--) {
      let k = 0;
      while (our[j] !== 8 + j) {
        const t = our[0];
        for (let idx = 0; idx < j; idx++) our[idx] = our[idx + 1];
        our[j] = t;
        k++;
      }
      b = (j + 1) * b + k;
    }
    return a * 24 + b;
  },
  set(cube: Cube, index: number): Cube {
    let a = (index / 24) | 0;
    let b = index % 24;

    const our = [8, 9, 10, 11];
    for (let j = 1; j <= 3; j++) {
      let k = b % (j + 1);
      b = (b / (j + 1)) | 0;
      while (k > 0) {
        const t = our[j];
        for (let idx = j; idx > 0; idx--) our[idx] = our[idx - 1];
        our[0] = t;
        k--;
      }
    }

    cube.ep.fill(-1);
    let x = 3;
    for (let j = 0; j < 12; j++) {
      const c = Cnk(11 - j, x + 1);
      if (a - c >= 0) {
        cube.ep[j] = our[3 - x];
        a -= c;
        x--;
      }
    }

    let nonSlice = 0;
    for (let j = 0; j < 12; j++) {
      if (cube.ep[j] === -1) {
        cube.ep[j] = nonSlice++;
      }
    }
    return cube;
  },
};

const cornerPermCoord = {
  get(cube: Cube): number {
    const cp = cube.cp;
    let idx = 0;
    for (let i = 0; i < 8; i++) {
      let smaller = 0;
      for (let j = i + 1; j < 8; j++) {
        if (cp[j] < cp[i]) smaller++;
      }
      idx = idx * (8 - i) + smaller;
    }
    return idx;
  },
  set(cube: Cube, idx: number): Cube {
    const avail = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 0; i < 8; i++) {
      let fact = factorial(7 - i);
      let rem = (idx / fact) | 0;
      idx %= fact;
      cube.cp[i] = avail.splice(rem, 1)[0];
    }
    return cube;
  },
};

const edgePermCoord = {
  get(cube: Cube): number {
    const ep = cube.ep;
    let idx = 0;
    for (let i = 0; i < 8; i++) {
      let smaller = 0;
      for (let j = i + 1; j < 8; j++) {
        if (ep[j] < ep[i]) smaller++;
      }
      idx = idx * (8 - i) + smaller;
    }
    return idx;
  },
  set(cube: Cube, idx: number): Cube {
    const avail = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 0; i < 8; i++) {
      let fact = factorial(7 - i);
      let rem = (idx / fact) | 0;
      idx %= fact;
      cube.ep[i] = avail.splice(rem, 1)[0];
    }
    for (let i = 8; i < 12; i++) cube.ep[i] = i;
    return cube;
  },
};

const slicePermCoord = {
  get(cube: Cube): number {
    const sp = [cube.ep[8] - 8, cube.ep[9] - 8, cube.ep[10] - 8, cube.ep[11] - 8];
    let idx = 0;
    for (let i = 0; i < 4; i++) {
      let smaller = 0;
      for (let j = i + 1; j < 4; j++) {
        if (sp[j] < sp[i]) smaller++;
      }
      idx = idx * (4 - i) + smaller;
    }
    return idx;
  },
  set(cube: Cube, idx: number): Cube {
    const avail = [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) {
      let fact = factorial(3 - i);
      let rem = (idx / fact) | 0;
      idx %= fact;
      cube.ep[8 + i] = 8 + avail.splice(rem, 1)[0];
    }
    return cube;
  },
};

export function getCoordinates(cube: Cube) {
  return {
    twist: twistCoord.get(cube),
    flip: flipCoord.get(cube),
    slice: sliceCoord.get(cube),
    cornerPerm: cornerPermCoord.get(cube),
    edgePerm: edgePermCoord.get(cube),
    slicePerm: slicePermCoord.get(cube),
  };
}

let cachedTables: any = null;

export function buildTables() {
  if (cachedTables) return cachedTables;
  const start = Date.now();
  console.log('[buildTables] Starting...');

  const twistMove = new Int32Array(2187 * 18);
  const flipMove = new Int32Array(2048 * 18);
  const sliceMove = new Int32Array(11880 * 18);

  const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
  const cornerPermMove = new Int32Array(40320 * 10);
  const edgePermMove = new Int32Array(40320 * 10);
  const slicePermMove = new Int32Array(24 * 10);

  const cube = new Cube();

  console.log('[buildTables] Building twistMove...');
  for (let i = 0; i < 2187; i++) {
    twistCoord.set(cube, i);
    for (let m = 0; m < 18; m++) {
      const c = cube.clone().turn(m);
      twistMove[i * 18 + m] = twistCoord.get(c);
    }
  }

  console.log('[buildTables] Building flipMove...');
  for (let i = 0; i < 2048; i++) {
    flipCoord.set(cube, i);
    for (let m = 0; m < 18; m++) {
      const c = cube.clone().turn(m);
      flipMove[i * 18 + m] = flipCoord.get(c);
    }
  }

  console.log('[buildTables] Building sliceMove...');
  for (let i = 0; i < 11880; i++) {
    sliceCoord.set(cube, i);
    for (let m = 0; m < 18; m++) {
      const c = cube.clone().turn(m);
      sliceMove[i * 18 + m] = sliceCoord.get(c);
    }
  }

  console.log('[buildTables] Building cornerPermMove...');
  for (let i = 0; i < 40320; i++) {
    cornerPermCoord.set(cube, i);
    for (let mIdx = 0; mIdx < MOVES2.length; mIdx++) {
      const m = MOVES2[mIdx];
      const c = cube.clone().turn(m);
      cornerPermMove[i * 10 + mIdx] = cornerPermCoord.get(c);
    }
  }

  console.log('[buildTables] Building edgePermMove...');
  for (let i = 0; i < 40320; i++) {
    edgePermCoord.set(cube, i);
    for (let mIdx = 0; mIdx < MOVES2.length; mIdx++) {
      const m = MOVES2[mIdx];
      const c = cube.clone().turn(m);
      edgePermMove[i * 10 + mIdx] = edgePermCoord.get(c);
    }
  }

  console.log('[buildTables] Building slicePermMove...');
  for (let i = 0; i < 24; i++) {
    slicePermCoord.set(cube, i);
    for (let mIdx = 0; mIdx < MOVES2.length; mIdx++) {
      const m = MOVES2[mIdx];
      const c = cube.clone().turn(m);
      slicePermMove[i * 10 + mIdx] = slicePermCoord.get(c);
    }
  }

  console.log('[buildTables] Building pruning tables...');
  const twistPrune = pruningTableBFS(2187, twistMove, 18);
  const flipPrune = pruningTableBFS(2048, flipMove, 18);
  const slicePrune = pruningTableBFS(11880, sliceMove, 18);

  const N_SLICE1 = 495;
  const sliceCombMove = new Int32Array(N_SLICE1 * 18);
  for (let i = 0; i < N_SLICE1; i++) {
    for (let m = 0; m < 18; m++) {
      sliceCombMove[i * 18 + m] = (sliceMove[i * 24 * 18 + m] / 24) | 0;
    }
  }

  const sliceTwistPrune = pruningTableCombined(N_SLICE1, 2187, sliceCombMove, twistMove, 18);
  const sliceFlipPrune = pruningTableCombined(N_SLICE1, 2048, sliceCombMove, flipMove, 18);

  const cornerPermPrune = pruningTableBFS(40320, cornerPermMove, MOVES2.length);
  const edgePermPrune = pruningTableBFS(40320, edgePermMove, MOVES2.length);
  const slicePermPrune = pruningTableBFS(24, slicePermMove, MOVES2.length);

  const buildTimeMs = Date.now() - start;
  console.log(`[buildTables] Done in ${buildTimeMs} ms.`);

  cachedTables = {
    twistMove,
    flipMove,
    sliceMove,
    cornerPermMove,
    edgePermMove,
    slicePermMove,
    twistPrune,
    flipPrune,
    slicePrune,
    sliceTwistPrune,
    sliceFlipPrune,
    cornerPermPrune,
    edgePermPrune,
    slicePermPrune,
    buildTimeMs,
  };
  return cachedTables;
}

function pruningTableBFS(size: number, moveTable: Int32Array, numMoves: number): Uint8Array {
  const table = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;

  table[0] = 0;
  queue[tail++] = 0;

  while (head < tail) {
    const i = queue[head++];
    const d = table[i];
    const row = i * numMoves;
    for (let m = 0; m < numMoves; m++) {
      const j = moveTable[row + m];
      if (table[j] === 255) {
        table[j] = d + 1;
        queue[tail++] = j;
      }
    }
  }
  return table;
}

function pruningTableCombined(size1: number, size2: number, move1: Int32Array, move2: Int32Array, numMoves: number): Uint8Array {
  const size = size1 * size2;
  const table = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;

  table[0] = 0;
  queue[tail++] = 0;

  while (head < tail) {
    const idx = queue[head++];
    const d = table[idx];
    const c1 = idx % size1;
    const c2 = (idx / size1) | 0;

    const row1 = c1 * numMoves;
    const row2 = c2 * numMoves;

    for (let m = 0; m < numMoves; m++) {
      const nc1 = move1[row1 + m];
      const nc2 = move2[row2 + m];
      const nidx = nc2 * size1 + nc1;
      if (table[nidx] === 255) {
        table[nidx] = d + 1;
        queue[tail++] = nidx;
      }
    }
  }
  return table;
}

export function phase1Heuristic(twist: number, flip: number, slice: number, tables: any): number {
  const comb = (slice / 24) | 0;
  return Math.max(
    tables.twistPrune[twist],
    tables.flipPrune[flip],
    tables.slicePrune[slice],
    tables.sliceTwistPrune[twist * 495 + comb],
    tables.sliceFlipPrune[flip * 495 + comb]
  );
}

export function phase2Heuristic(cornerPerm: number, edgePerm: number, slicePerm: number, tables: any): number {
  return Math.max(
    tables.cornerPermPrune[cornerPerm],
    tables.edgePermPrune[edgePerm],
    tables.slicePermPrune[slicePerm]
  );
}
