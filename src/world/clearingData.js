export const CLEARING_01 = {
  vantageStump: {
    position: [0, 0.4, 10],
    radius: 0.75,
    height: 0.8,
    eyePosition: [0, 2.2, 10],
    lookTarget: [0.5, 0.5, -4.0]
  },
  pedestal: {
    position: [-2.8, 0, 8.2],
    rotationY: 0.45
  },
  totem: {
    position: [3.2, 0, 7.5],
    radius: 0.45,
    height: 3.2
  },
  fallenLog: {
    start: [-3.5, 0.8, 3.0],
    end: [-0.5, 0.8, 1.0],
    radius: 0.28
  },
  creekBend: [
    [-0.75, 0.1, -3.5],
    [0.6, 0.1, -5.2],
    [2.4, 0.1, -6.0],
    [3.8, 0.1, -4.8]
  ],
  occluders: [
    { id: "tree_west_1", type: "cylinder", pos: [-6.0, 3.0, 2.0], radius: 0.55, height: 6.0 },
    { id: "tree_west_2", type: "cylinder", pos: [-5.5, 3.0, -4.5], radius: 0.65, height: 6.0 },
    { id: "tree_east_1", type: "cylinder", pos: [6.2, 3.0, 1.5], radius: 0.6, height: 6.0 },
    { id: "tree_east_2", type: "cylinder", pos: [5.8, 3.0, -6.5], radius: 0.7, height: 6.0 },
    { id: "tree_north_1", type: "cylinder", pos: [-2.0, 3.0, -10.0], radius: 0.75, height: 6.0 },
    { id: "tree_north_2", type: "cylinder", pos: [2.5, 3.0, -10.5], radius: 0.7, height: 6.0 },
    { id: "boulder_west", type: "sphere", pos: [-4.8, 0.7, -0.5], radius: 0.9 },
    { id: "boulder_east", type: "sphere", pos: [5.0, 0.6, -2.5], radius: 0.8 }
  ]
};
