// ForestWitness 2 — Sequel Difficulty Calibration (picks up after ForestWitness 1)
// 5 Forest Stands x (5 Grid Pedestals + 1 Signature World-Space EP) = 30 Puzzles

function makeStandardEP({ id, name, stumpX = 0, stumpZ = 10, logStart, logEnd, creekBend, occluders }) {
  const stumpHeight = 0.72;
  const eyePosition = [stumpX, stumpHeight + 1.62, stumpZ];
  const lookTarget = [
    (logEnd[0] + creekBend[0][0]) * 0.5,
    0.75,
    (logEnd[2] + creekBend[0][2]) * 0.5
  ];
  return {
    id,
    name,
    cameraFov: 55,
    vantageStump: {
      position: [stumpX, stumpHeight / 2, stumpZ],
      radius: 0.85,
      height: stumpHeight,
      eyePosition,
      lookTarget
    },
    fallenLog: {
      start: logStart,
      end: logEnd,
      radius: 0.24
    },
    creekBend,
    occluders,
    offStumpTestEye: [stumpX + 3.2, 1.7, stumpZ + 1.8]
  };
}

export const STANDS = [
  // =========================================================================
  // STAND 1: Sunlit Clearing — 3-Color Separation + Broken Edges (4x4 -> 5x5)
  // =========================================================================
  {
    id: "stand_01",
    index: 0,
    name: "Stand 1: Sunlit Clearing",
    ruleSummary: "3-Color Separation",
    mood: { sky: 0x98b0a8, fog: 0x98b0a8, fogDensity: 0.022, sun: 0xfff4d8, sunIntensity: 1.55 },
    pedestalPosition: [-4.4, 0, 8.0],
    pedestalRotationY: 0.55,
    pedestals: [
      {
        id: "s1_p1", title: "Three-Way Split", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        blockedEdges: [[[0, 2], [1, 2]]],
        requiredNodes: [[1, 1], [2, 2]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 0, y: 2, color: "moss" },
          { x: 2, y: 0, color: "slate" }
        ]
      },
      {
        id: "s1_p2", title: "Canopy Pockets", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        blockedEdges: [[[1, 2], [1, 3]], [[2, 0], [2, 1]]],
        requiredNodes: [[0, 2], [3, 1]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 1, y: 2, color: "moss" }, { x: 2, y: 2, color: "moss" },
          { x: 2, y: 0, color: "slate" }
        ]
      },
      {
        id: "s1_p3", title: "Tri-Band Crossing", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        blockedEdges: [[[0, 3], [1, 3]], [[2, 1], [3, 1]]],
        requiredNodes: [[0, 2], [1, 0], [2, 3]],
        squares: [
          { x: 0, y: 0, color: "amber" }, { x: 0, y: 1, color: "amber" },
          { x: 1, y: 1, color: "moss" },
          { x: 2, y: 1, color: "slate" }, { x: 2, y: 2, color: "slate" }
        ]
      },
      {
        id: "s1_p4", title: "Sunlit Terraces", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 2], [1, 3]], [[2, 2], [3, 2]]],
        requiredNodes: [[0, 2], [2, 0], [3, 3]],
        squares: [
          { x: 0, y: 0, color: "amber" }, { x: 1, y: 1, color: "amber" },
          { x: 0, y: 3, color: "moss" },  { x: 2, y: 3, color: "moss" },
          { x: 3, y: 0, color: "slate" }, { x: 3, y: 2, color: "slate" }
        ]
      },
      {
        id: "s1_p5", title: "Clearing Labyrinth", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 1], [2, 1]], [[2, 3], [3, 3]]],
        requiredNodes: [[0, 3], [3, 4], [4, 1]],
        squares: [
          { x: 0, y: 1, color: "amber" },
          { x: 1, y: 2, color: "moss" },  { x: 2, y: 0, color: "moss" },
          { x: 3, y: 2, color: "slate" }, { x: 3, y: 3, color: "slate" }
        ]
      }
    ],
    ep: makeStandardEP({
      id: "s1_ep",
      name: "Fallen Log & Forest Pool",
      stumpX: 0,
      stumpZ: 10,
      logStart: [-3.2, 0.30, 2.6],
      logEnd: [-0.35, 1.15, 2.2],
      creekBend: [
        [-0.4, 0.08, -2.1],
        [0.9, 0.08, -2.5],
        [2.2, 0.08, -2.0],
        [3.3, 0.08, -1.1]
      ],
      occluders: [
        { id: "pine_left", type: "cylinder", pos: [-5.8, 3.0, 1.5], radius: 0.55, height: 6.0 },
        { id: "pine_right", type: "cylinder", pos: [5.4, 3.0, 1.0], radius: 0.55, height: 6.0 },
        { id: "boulder_west", type: "sphere", pos: [-5.1, 0.8, -0.4], radius: 0.9 },
        { id: "boulder_east", type: "sphere", pos: [4.5, 0.65, -0.5], radius: 0.75 }
      ]
    })
  },

  // =========================================================================
  // STAND 2: Mossy Hollow — Paired Stars (Suns) (4x4 -> 5x5)
  // =========================================================================
  {
    id: "stand_02",
    index: 1,
    name: "Stand 2: Mossy Hollow",
    ruleSummary: "Paired Stars",
    mood: { sky: 0x89a69d, fog: 0x89a69d, fogDensity: 0.025, sun: 0xf6ebd2, sunIntensity: 1.42 },
    pedestalPosition: [-4.4, 0, 8.0],
    pedestalRotationY: 0.55,
    pedestals: [
      {
        id: "s2_p1", title: "Twin Suns", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        stars: [
          { x: 0, y: 1, color: "amber" }, { x: 1, y: 2, color: "amber" },
          { x: 2, y: 0, color: "moss" },  { x: 2, y: 1, color: "moss" }
        ]
      },
      {
        id: "s2_p2", title: "Four Amber Stars", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        stars: [
          { x: 0, y: 0, color: "amber" }, { x: 1, y: 1, color: "amber" },
          { x: 0, y: 2, color: "amber" }, { x: 2, y: 0, color: "amber" }
        ]
      },
      {
        id: "s2_p3", title: "Star & Stone", cols: 4, rows: 4, start: [0, 0], end: [3, 3],
        requiredNodes: [[1, 2]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 2, y: 2, color: "moss" }
        ],
        stars: [
          { x: 0, y: 2, color: "amber" },
          { x: 1, y: 0, color: "moss" }
        ]
      },
      {
        id: "s2_p4", title: "Constellation Split", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 0], [1, 1]], [[2, 1], [3, 1]]],
        stars: [
          { x: 0, y: 3, color: "amber" }, { x: 1, y: 2, color: "amber" },
          { x: 0, y: 0, color: "amber" }, { x: 3, y: 3, color: "amber" },
          { x: 1, y: 0, color: "slate" }, { x: 3, y: 1, color: "slate" }
        ]
      },
      {
        id: "s2_p5", title: "Hollow Triad", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        requiredNodes: [[1, 2], [3, 2]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 3, y: 0, color: "moss" }
        ],
        stars: [
          { x: 0, y: 1, color: "amber" },
          { x: 3, y: 1, color: "moss" },
          { x: 0, y: 3, color: "slate" }, { x: 3, y: 3, color: "slate" }
        ]
      }
    ],
    ep: makeStandardEP({
      id: "s2_ep",
      name: "Hollow Cedar & Mossy Pool",
      stumpX: 0.6,
      stumpZ: 10.0,
      logStart: [3.4, 0.30, 2.8],
      logEnd: [0.45, 1.15, 2.2],
      creekBend: [
        [0.37, 0.08, -2.1],
        [-0.95, 0.08, -2.5],
        [-2.25, 0.08, -2.0],
        [-3.35, 0.08, -1.1]
      ],
      occluders: [
        { id: "s2_pine_l", type: "cylinder", pos: [-5.5, 3.0, 1.8], radius: 0.55, height: 6.0 },
        { id: "s2_pine_r", type: "cylinder", pos: [5.2, 3.0, 0.8], radius: 0.55, height: 6.0 },
        { id: "s2_boulder_w", type: "sphere", pos: [-5.2, 0.8, -0.2], radius: 0.85 }
      ]
    })
  },

  // =========================================================================
  // STAND 3: Twin Canopy — Symmetry + Paired Stars (4x4 -> 5x5)
  // =========================================================================
  {
    id: "stand_03",
    index: 2,
    name: "Stand 3: Twin Canopy",
    ruleSummary: "Symmetry & Stars",
    mood: { sky: 0xa4bcb4, fog: 0xa4bcb4, fogDensity: 0.02, sun: 0xfff6dc, sunIntensity: 1.6 },
    pedestalPosition: [-4.4, 0, 8.0],
    pedestalRotationY: 0.55,
    pedestals: [
      {
        id: "s3_p1", title: "Reflected Canopy", cols: 4, rows: 4, start: [0, 0], end: [1, 3],
        symmetry: "horizontal",
        requiredNodes: [[0, 2]],
        squares: [{ x: 0, y: 2, color: "amber" }, { x: 2, y: 2, color: "amber" }],
        stars: [{ x: 0, y: 0, color: "moss" }, { x: 2, y: 0, color: "moss" }]
      },
      {
        id: "s3_p2", title: "Three Columns", cols: 4, rows: 4, start: [0, 0], end: [1, 3],
        symmetry: "horizontal",
        requiredNodes: [[1, 1]],
        stars: [
          { x: 0, y: 0, color: "amber" }, { x: 0, y: 2, color: "amber" },
          { x: 1, y: 0, color: "moss" },  { x: 1, y: 2, color: "moss" },
          { x: 2, y: 0, color: "slate" }, { x: 2, y: 2, color: "slate" }
        ]
      },
      {
        id: "s3_p3", title: "Rotational Twins", cols: 4, rows: 4, start: [0, 0], end: [1, 3],
        symmetry: "point",
        stars: [
          { x: 0, y: 1, color: "amber" }, { x: 0, y: 2, color: "amber" },
          { x: 2, y: 0, color: "moss" },  { x: 2, y: 1, color: "moss" },
          { x: 1, y: 0, color: "slate" }, { x: 1, y: 2, color: "slate" }
        ]
      },
      {
        id: "s3_p4", title: "Mirrored Alcoves", cols: 5, rows: 5, start: [0, 0], end: [1, 4],
        symmetry: "horizontal",
        requiredNodes: [[0, 3], [1, 1]],
        squares: [{ x: 0, y: 1, color: "amber" }, { x: 3, y: 1, color: "moss" }],
        stars: [
          { x: 0, y: 0, color: "amber" },
          { x: 3, y: 0, color: "moss" },
          { x: 1, y: 1, color: "slate" }, { x: 2, y: 3, color: "slate" }
        ]
      },
      {
        id: "s3_p5", title: "Inverted Sanctuary", cols: 5, rows: 5, start: [0, 0], end: [1, 4],
        symmetry: "point",
        requiredNodes: [[1, 2]],
        squares: [
          { x: 0, y: 1, color: "amber" }, { x: 3, y: 2, color: "amber" },
          { x: 1, y: 1, color: "moss" },  { x: 2, y: 2, color: "moss" }
        ],
        stars: [
          { x: 0, y: 3, color: "amber" },
          { x: 3, y: 0, color: "amber" }
        ]
      }
    ],
    ep: makeStandardEP({
      id: "s3_ep",
      name: "Twin-Trunk Span & Canopy Pool",
      stumpX: -1.6,
      stumpZ: 10.4,
      logStart: [-3.8, 0.32, 3.0],
      logEnd: [-1.0, 1.16, 2.4],
      creekBend: [
        [-0.67, 0.08, -2.0],
        [0.55, 0.08, -2.6],
        [1.65, 0.08, -1.6],
        [2.95, 0.08, -2.4]
      ],
      occluders: [
        { id: "s3_pine_l", type: "cylinder", pos: [-5.6, 3.0, 1.2], radius: 0.55, height: 6.0 },
        { id: "s3_pine_r", type: "cylinder", pos: [5.5, 3.0, 1.2], radius: 0.55, height: 6.0 },
        { id: "s3_boulder_e", type: "sphere", pos: [4.6, 0.7, -0.6], radius: 0.75 }
      ]
    })
  },

  // =========================================================================
  // STAND 4: River Bend — Broken Edges + 3-Color + Stars (5x5)
  // =========================================================================
  {
    id: "stand_04",
    index: 3,
    name: "Stand 4: River Bend",
    ruleSummary: "Broken Corridors",
    mood: { sky: 0x8ea9b5, fog: 0x8ea9b5, fogDensity: 0.023, sun: 0xffeacc, sunIntensity: 1.48 },
    pedestalPosition: [-4.4, 0, 8.0],
    pedestalRotationY: 0.55,
    pedestals: [
      {
        id: "s4_p1", title: "Washed-Out Crossing", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[0, 1], [1, 1]], [[2, 3], [2, 4]], [[3, 0], [4, 0]]],
        requiredNodes: [[0, 2], [3, 3]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 0, y: 3, color: "moss" },
          { x: 3, y: 1, color: "slate" }
        ],
        stars: [
          { x: 1, y: 1, color: "amber" },
          { x: 2, y: 3, color: "moss" },
          { x: 3, y: 2, color: "slate" }
        ]
      },
      {
        id: "s4_p2", title: "Split Current", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 0], [1, 1]], [[1, 3], [1, 4]], [[3, 1], [3, 2]]],
        requiredNodes: [[0, 2], [2, 3], [4, 2]],
        squares: [{ x: 3, y: 1, color: "moss" }, { x: 0, y: 0, color: "slate" }],
        stars: [
          { x: 0, y: 3, color: "amber" }, { x: 3, y: 3, color: "amber" },
          { x: 3, y: 0, color: "slate" }
        ]
      },
      {
        id: "s4_p3", title: "River Serpentine", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[0, 2], [1, 2]], [[2, 2], [3, 2]], [[3, 2], [4, 2]]],
        squares: [
          { x: 0, y: 1, color: "amber" }, { x: 1, y: 2, color: "moss" },
          { x: 2, y: 1, color: "slate" }, { x: 3, y: 2, color: "amber" }
        ],
        stars: [
          { x: 0, y: 3, color: "amber" }, { x: 1, y: 0, color: "moss" },
          { x: 2, y: 3, color: "slate" }, { x: 3, y: 0, color: "amber" }
        ]
      },
      {
        id: "s4_p4", title: "Broken Reflection", cols: 5, rows: 5, start: [0, 0], end: [1, 4],
        symmetry: "horizontal",
        blockedEdges: [[[0, 3], [1, 3]], [[1, 0], [1, 1]]],
        stars: [
          { x: 0, y: 2, color: "amber" }, { x: 0, y: 3, color: "amber" },
          { x: 3, y: 2, color: "moss" },  { x: 3, y: 3, color: "moss" },
          { x: 1, y: 0, color: "slate" }, { x: 2, y: 0, color: "slate" }
        ]
      },
      {
        id: "s4_p5", title: "Rivergate", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[2, 1], [2, 2]], [[2, 3], [3, 3]]],
        requiredNodes: [[3, 0], [1, 2]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 1, y: 1, color: "moss" },
          { x: 2, y: 2, color: "slate" }
        ],
        stars: [
          { x: 2, y: 0, color: "amber" },
          { x: 3, y: 1, color: "moss" },
          { x: 3, y: 3, color: "slate" }
        ]
      }
    ],
    ep: makeStandardEP({
      id: "s4_ep",
      name: "Driftwood & Deep Pool",
      stumpX: 1.5,
      stumpZ: 9.6,
      logStart: [3.6, 0.28, 3.2],
      logEnd: [0.95, 1.24, 2.4],
      creekBend: [
        [0.62, 0.08, -1.9],
        [-0.55, 0.08, -2.6],
        [-1.65, 0.08, -2.2],
        [-1.35, 0.08, -1.0]
      ],
      occluders: [
        { id: "s4_pine_l", type: "cylinder", pos: [-5.8, 3.0, 1.5], radius: 0.55, height: 6.0 },
        { id: "s4_pine_r", type: "cylinder", pos: [5.4, 3.0, 1.0], radius: 0.55, height: 6.0 }
      ]
    })
  },

  // =========================================================================
  // STAND 5: Ancient Grove — Grand Sequel Synthesis (All 5x5)
  // =========================================================================
  {
    id: "stand_05",
    index: 4,
    name: "Stand 5: Ancient Grove",
    ruleSummary: "Grand Synthesis",
    mood: { sky: 0xb2b89e, fog: 0xb2b89e, fogDensity: 0.024, sun: 0xffe2ad, sunIntensity: 1.65 },
    pedestalPosition: [-4.4, 0, 8.0],
    pedestalRotationY: 0.55,
    pedestals: [
      {
        id: "s5_p1", title: "Grove Threshold", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 0], [1, 1]], [[2, 2], [3, 2]], [[3, 3], [3, 4]]],
        requiredNodes: [[0, 2], [2, 0], [3, 2], [1, 4]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 2, y: 0, color: "moss" },
          { x: 3, y: 0, color: "slate" }
        ],
        stars: [
          { x: 1, y: 1, color: "amber" },
          { x: 0, y: 3, color: "moss" },
          { x: 1, y: 3, color: "slate" },
          { x: 3, y: 2, color: "amber" }, { x: 3, y: 3, color: "amber" }
        ]
      },
      {
        id: "s5_p2", title: "Symmetric Vault", cols: 5, rows: 5, start: [0, 0], end: [1, 4],
        symmetry: "horizontal",
        blockedEdges: [[[0, 1], [1, 1]]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 3, y: 0, color: "moss" },
          { x: 0, y: 3, color: "slate" }, { x: 3, y: 3, color: "slate" }
        ],
        stars: [
          { x: 0, y: 1, color: "amber" },
          { x: 3, y: 1, color: "moss" },
          { x: 1, y: 1, color: "amber" }, { x: 2, y: 2, color: "amber" }
        ]
      },
      {
        id: "s5_p3", title: "Elder Mirror", cols: 5, rows: 5, start: [0, 0], end: [1, 4],
        symmetry: "point",
        blockedEdges: [[[0, 1], [1, 1]]],
        requiredNodes: [[0, 2], [1, 3]],
        squares: [
          { x: 0, y: 2, color: "amber" },
          { x: 3, y: 0, color: "moss" },
          { x: 1, y: 1, color: "slate" }
        ],
        stars: [
          { x: 0, y: 3, color: "amber" },
          { x: 3, y: 1, color: "moss" },
          { x: 2, y: 2, color: "slate" }
        ]
      },
      {
        id: "s5_p4", title: "Root Labyrinth", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[0, 2], [1, 2]], [[2, 2], [3, 2]], [[3, 0], [3, 1]]],
        requiredNodes: [[2, 0], [1, 3], [4, 2]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 3, y: 0, color: "moss" }
        ],
        stars: [
          { x: 0, y: 3, color: "amber" },
          { x: 1, y: 2, color: "moss" },
          { x: 3, y: 2, color: "slate" }, { x: 3, y: 3, color: "slate" }
        ]
      },
      {
        id: "s5_p5", title: "Heart of the Forest", cols: 5, rows: 5, start: [0, 0], end: [4, 4],
        blockedEdges: [[[1, 1], [2, 1]], [[2, 2], [3, 2]], [[1, 3], [1, 4]]],
        requiredNodes: [[0, 2], [2, 0], [4, 2], [2, 4]],
        squares: [
          { x: 0, y: 0, color: "amber" },
          { x: 0, y: 2, color: "moss" },
          { x: 0, y: 3, color: "slate" },
          { x: 3, y: 0, color: "moss" },
          { x: 3, y: 2, color: "amber" }
        ],
        stars: [
          { x: 1, y: 0, color: "moss" },
          { x: 3, y: 1, color: "slate" },
          { x: 2, y: 0, color: "amber" }, { x: 2, y: 2, color: "amber" },
          { x: 2, y: 3, color: "amber" }
        ]
      }
    ],
    ep: makeStandardEP({
      id: "s5_ep",
      name: "Ancient Fallen Oak & Golden Pool",
      stumpX: -0.4,
      stumpZ: 10.6,
      logStart: [-3.9, 0.30, 2.4],
      logEnd: [-0.25, 1.20, 2.0],
      creekBend: [
        [-0.17, 0.08, -2.4],
        [1.35, 0.08, -2.9],
        [2.85, 0.08, -2.3],
        [4.1, 0.08, -1.1]
      ],
      occluders: [
        { id: "s5_pine_l", type: "cylinder", pos: [-5.8, 3.0, 1.5], radius: 0.55, height: 6.0 },
        { id: "s5_pine_r", type: "cylinder", pos: [5.4, 3.0, 1.0], radius: 0.55, height: 6.0 },
        { id: "s5_boulder_w", type: "sphere", pos: [-5.1, 0.8, -0.4], radius: 0.9 },
        { id: "s5_boulder_e", type: "sphere", pos: [4.5, 0.65, -0.5], radius: 0.75 }
      ]
    })
  }
];