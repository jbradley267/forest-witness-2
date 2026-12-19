import { CLEARING_01 } from "../world/clearingData.js";

export const EP_LOG_CREEK = {
  id: "ep_01_log_creek",
  name: "Fallen Log & Creek Bend",
  alignmentToleranceNDC: 0.035,
  cameraFov: 60,
  cameraAspect: 16 / 9,
  vantageEye: CLEARING_01.vantageStump.eyePosition,
  lookTarget: CLEARING_01.vantageStump.lookTarget,
  segments: [
    {
      id: "log_spine",
      points: [
        CLEARING_01.fallenLog.start,
        [-2.0, 0.8, 2.0],
        CLEARING_01.fallenLog.end
      ]
    },
    {
      id: "creek_bend",
      points: CLEARING_01.creekBend
    }
  ]
};
