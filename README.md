# Rubik's Cube Solver

[![Rubik's Cube Solver](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/bangandrii/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/bangandrii/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

A Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver, 6 December 2026" bounty. One program answers all 10 instances of a set in a single run, writing a move string for each scrambled cube.

## How it works

The solver implements Herbert Kociemba's two-phase algorithm from scratch:

- **Cubie model** (`cube.ts`): corner/edge permutation and orientation, with the 18 half-turn-metric moves.
- **Pruning tables** (`tables.ts`): corner twist, edge flip, slice positions and phase-2 permutation tables, all computed at startup — nothing is shipped as data.
- **Search** (`search.ts`): a branch-and-bound two-phase search. Phase 1 drives the cube into the G1 subgroup; phase 2 finishes it using only quarter turns of U/D and half turns of the other faces. The search explores phase-1 depths in a single pass, tries phase 2 at every G1 node, and keeps the shortest solution found within a fixed per-cube node budget (30,000,000 nodes), so the answer never depends on the wall clock.
- **Determinism**: fixed move ordering and fixed node budgets — two runs on the same set write byte-identical outputs.

`main.ts` reads each `/input/<id>/cube.txt` (54-letter facelet string, Kociemba order) and writes `/output/<id>/solution.txt`.

## Local run

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Practice result

Score **609,948** on the kit's practice set (house baseline two-phase 1.0.0: 585,405), average 21.1 moves, ~13 s for the whole set — well inside the 60 s wall budget.

## License

MIT. See `LICENSE`.
