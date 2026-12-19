export function edgeKey(ax, ay, bx, by) {
  if (ax < bx || (ax === bx && ay < by)) return `${ax},${ay}-${bx},${by}`;
  return `${bx},${by}-${ax},${ay}`;
}

export function mirrorNode(puzzle, [x, y]) {
  if (puzzle.symmetry === "horizontal") {
    return [puzzle.cols - 1 - x, y];
  }
  if (puzzle.symmetry === "point") {
    return [puzzle.cols - 1 - x, puzzle.rows - 1 - y];
  }
  return null;
}

export function getBlockedSet(puzzle) {
  const set = new Set();
  for (const [a, b] of puzzle.blockedEdges || []) {
    set.add(edgeKey(a[0], a[1], b[0], b[1]));
  }
  return set;
}

export function validatePedestalPath(puzzle, path) {
  if (!path || path.length < 2) return false;

  const [sx, sy] = puzzle.start;
  const [ex, ey] = puzzle.end;
  const first = path[0];
  const last = path[path.length - 1];
  if (first[0] !== sx || first[1] !== sy) return false;
  if (last[0] !== ex || last[1] !== ey) return false;

  const blocked = getBlockedSet(puzzle);
  const visited = new Set();
  const pathEdges = new Set();

  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    if (x < 0 || x >= puzzle.cols || y < 0 || y >= puzzle.rows) return false;
    const key = `${x},${y}`;
    if (visited.has(key)) return false;
    visited.add(key);

    if (i > 0) {
      const [px, py] = path[i - 1];
      if (Math.abs(x - px) + Math.abs(y - py) !== 1) return false;
      const ek = edgeKey(px, py, x, y);
      if (blocked.has(ek)) return false;
      pathEdges.add(ek);
    }
  }

  // Symmetry line validation
  if (puzzle.symmetry) {
    const mirrorVisited = new Set();
    for (let i = 0; i < path.length; i++) {
      const [mx, my] = mirrorNode(puzzle, path[i]);
      const mk = `${mx},${my}`;
      if (visited.has(mk) || mirrorVisited.has(mk)) return false;
      mirrorVisited.add(mk);

      if (i > 0) {
        const [pmx, pmy] = mirrorNode(puzzle, path[i - 1]);
        const mek = edgeKey(pmx, pmy, mx, my);
        if (blocked.has(mek)) return false;
        pathEdges.add(mek);
      }
    }
    for (const mk of mirrorVisited) visited.add(mk);
  }

  // Required golden dots
  for (const [rx, ry] of puzzle.requiredNodes || []) {
    if (!visited.has(`${rx},${ry}`)) return false;
  }

  // Region rules: Color-Separation Squares & Paired Stars (Suns)
  const hasSquares = puzzle.squares && puzzle.squares.length > 0;
  const hasStars = puzzle.stars && puzzle.stars.length > 0;
  if (hasSquares || hasStars) {
    const cellCols = puzzle.cols - 1;
    const cellRows = puzzle.rows - 1;
    const squareMap = new Map();
    const starMap = new Map();

    for (const sq of puzzle.squares || []) {
      squareMap.set(`${sq.x},${sq.y}`, sq.color);
    }
    for (const st of puzzle.stars || []) {
      starMap.set(`${st.x},${st.y}`, st.color);
    }

    const seenCells = new Set();
    for (let cx = 0; cx < cellCols; cx++) {
      for (let cy = 0; cy < cellRows; cy++) {
        const startKey = `${cx},${cy}`;
        if (seenCells.has(startKey)) continue;

        const queue = [[cx, cy]];
        seenCells.add(startKey);
        const squareColors = new Set();
        const starColors = new Set();
        const symbolCountsByColor = new Map();

        while (queue.length > 0) {
          const [x, y] = queue.shift();
          const k = `${x},${y}`;

          const sqColor = squareMap.get(k);
          if (sqColor) {
            squareColors.add(sqColor);
            symbolCountsByColor.set(sqColor, (symbolCountsByColor.get(sqColor) || 0) + 1);
          }
          const stColor = starMap.get(k);
          if (stColor) {
            starColors.add(stColor);
            symbolCountsByColor.set(stColor, (symbolCountsByColor.get(stColor) || 0) + 1);
          }

          const neighbors = [
            { nx: x + 1, ny: y, ek: edgeKey(x + 1, y, x + 1, y + 1) },
            { nx: x - 1, ny: y, ek: edgeKey(x, y, x, y + 1) },
            { nx: x, ny: y + 1, ek: edgeKey(x, y + 1, x + 1, y + 1) },
            { nx: x, ny: y - 1, ek: edgeKey(x, y, x + 1, y) }
          ];
          for (const nb of neighbors) {
            if (nb.nx < 0 || nb.nx >= cellCols || nb.ny < 0 || nb.ny >= cellRows) continue;
            if (pathEdges.has(nb.ek)) continue;
            const nk = `${nb.nx},${nb.ny}`;
            if (!seenCells.has(nk)) {
              seenCells.add(nk);
              queue.push([nb.nx, nb.ny]);
            }
          }
        }

        // Rule 1: Squares of different colors cannot share a region
        if (squareColors.size > 1) return false;

        // Rule 2: Every star must share its region with EXACTLY 1 other symbol (star or square) of the same color
        for (const sc of starColors) {
          if (symbolCountsByColor.get(sc) !== 2) return false;
        }
      }
    }
  }

  return true;
}

export function solvePedestal(puzzle, maxStates = 400000) {
  const blocked = getBlockedSet(puzzle);
  const [sx, sy] = puzzle.start;
  const [ex, ey] = puzzle.end;
  const path = [[sx, sy]];
  const visited = new Set([`${sx},${sy}`]);

  if (puzzle.symmetry) {
    const [msx, msy] = mirrorNode(puzzle, [sx, sy]);
    if (msx === sx && msy === sy) return null;
    visited.add(`${msx},${msy}`);
  }

  let states = 0;
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function dfs(x, y) {
    if (++states > maxStates) return null;
    if (x === ex && y === ey) {
      if (validatePedestalPath(puzzle, path)) {
        return path.map((p) => [p[0], p[1]]);
      }
      return null;
    }

    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= puzzle.cols || ny < 0 || ny >= puzzle.rows) continue;
      if (blocked.has(edgeKey(x, y, nx, ny))) continue;
      const nk = `${nx},${ny}`;
      if (visited.has(nk)) continue;

      let mnk = null;
      if (puzzle.symmetry) {
        const [pmx, pmy] = mirrorNode(puzzle, [x, y]);
        const [mnx, mny] = mirrorNode(puzzle, [nx, ny]);
        if (mnx === nx && mny === ny) continue;
        if (blocked.has(edgeKey(pmx, pmy, mnx, mny))) continue;
        mnk = `${mnx},${mny}`;
        if (visited.has(mnk)) continue;
      }

      visited.add(nk);
      if (mnk) visited.add(mnk);
      path.push([nx, ny]);

      const found = dfs(nx, ny);
      if (found) return found;

      path.pop();
      visited.delete(nk);
      if (mnk) visited.delete(mnk);
    }
    return null;
  }

  return dfs(sx, sy);
}

export function countSolutions(puzzle, limit = 50, maxStates = 600000) {
  const blocked = getBlockedSet(puzzle);
  const [sx, sy] = puzzle.start;
  const [ex, ey] = puzzle.end;
  const path = [[sx, sy]];
  const visited = new Set([`${sx},${sy}`]);

  if (puzzle.symmetry) {
    const [msx, msy] = mirrorNode(puzzle, [sx, sy]);
    if (msx === sx && msy === sy) return { count: 0, sample: null };
    visited.add(`${msx},${msy}`);
  }

  let states = 0;
  let count = 0;
  let sample = null;
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function dfs(x, y) {
    if (++states > maxStates || count >= limit) return;
    if (x === ex && y === ey) {
      if (validatePedestalPath(puzzle, path)) {
        count++;
        if (!sample) sample = path.map((p) => [p[0], p[1]]);
      }
      return;
    }

    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= puzzle.cols || ny < 0 || ny >= puzzle.rows) continue;
      if (blocked.has(edgeKey(x, y, nx, ny))) continue;
      const nk = `${nx},${ny}`;
      if (visited.has(nk)) continue;

      let mnk = null;
      if (puzzle.symmetry) {
        const [pmx, pmy] = mirrorNode(puzzle, [x, y]);
        const [mnx, mny] = mirrorNode(puzzle, [nx, ny]);
        if (mnx === nx && mny === ny) continue;
        if (blocked.has(edgeKey(pmx, pmy, mnx, mny))) continue;
        mnk = `${mnx},${mny}`;
        if (visited.has(mnk)) continue;
      }

      visited.add(nk);
      if (mnk) visited.add(mnk);
      path.push([nx, ny]);
      dfs(nx, ny);
      path.pop();
      visited.delete(nk);
      if (mnk) visited.delete(mnk);
    }
  }

  dfs(sx, sy);
  return { count, sample };
}