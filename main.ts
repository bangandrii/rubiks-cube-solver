// main.ts for Rubik's Cube solver entry
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { Cube } from './cube.ts';
import { buildTables } from './tables.ts';
import { solveCube, replayCheck, moveName } from './search.ts';

function main() {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

  if (!fs.existsSync(inputDir)) {
    console.error(`Input directory does not exist: ${inputDir}`);
    process.exit(1);
  }

  console.log('Building tables...');
  const tables = buildTables();
  console.log(`Tables built in ${tables.buildTimeMs} ms.`);

  const entries = fs.readdirSync(inputDir, { withFileTypes: true });
  const instanceIds = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const nodeBudget = 30000000;

  for (const id of instanceIds) {
    const cubePath = path.join(inputDir, id, 'cube.txt');
    if (!fs.existsSync(cubePath)) continue;

    const cubeText = fs.readFileSync(cubePath, 'utf8').trim();
    const cube = Cube.fromFacelets(cubeText);
    if (!cube) {
      console.error(`Invalid cube facelet string for instance ${id}`);
      const outInstanceDir = path.join(outputDir, id);
      fs.mkdirSync(outInstanceDir, { recursive: true });
      fs.writeFileSync(path.join(outInstanceDir, 'solution.txt'), '\n', 'utf8');
      continue;
    }

    let solution = solveCube(cube, tables, nodeBudget);
    let verified = replayCheck(cube, solution);

    if (!verified) {
      console.error(`Verification failed for instance ${id} with budget ${nodeBudget}, retrying with double budget...`);
      solution = solveCube(cube, tables, nodeBudget * 2);
      verified = replayCheck(cube, solution);
    }

    let solutionText = '\n';
    let solutionLength = 0;
    const nodesUsed = (solution as any).nodes || 0;

    if (verified && solution.length > 0) {
      solutionLength = solution.length;
      solutionText = solution.map(moveName).join(' ') + '\n';
    } else {
      console.error(`Solution for instance ${id} failed verification or was empty.`);
      solutionText = '\n';
    }

    const outInstanceDir = path.join(outputDir, id);
    fs.mkdirSync(outInstanceDir, { recursive: true });
    fs.writeFileSync(path.join(outInstanceDir, 'solution.txt'), solutionText, 'utf8');

    console.log(`Instance ${id}: length ${solutionLength}, nodes ${nodesUsed}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
