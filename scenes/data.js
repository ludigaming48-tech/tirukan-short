// data.js — 5 beat tiruan PERSIS demo Bookshelf 87qq6Mzz2D8.
// VO + CAPTION eksak dari BEATS.md. Timing dibaca dari
// audio/voice_timeline.json (ASLI, bila sudah ada); fallback:
// scenes/timeline-provisional.json (B1 8, B2 9, B3 8, B4 7, B5 8 dtk).
// cam: keyframe p0->p1 / t0->t1 (smoothstep, TIDAK PERNAH diam — P7).
// sun: SATU DirectionalLight (P6): az 90=timur pagi, 270=barat senja.
export const SEGMENTS = [
{
  seg: 1,
  set: "highway",
  sun: {"az": 150, "el": 60, "int": 2.4, "col": 16773840, "sky": 0x87CEEB},
  cam: {"p0": [0, 7.5, 16], "p1": [0, 5.5, 11], "t0": [0, 1.2, -20], "t1": [0, 1.0, -30], "fov": 50, "roll": 0.0},
  vo: "Look at this road. Straight, quiet, nothing for miles. One worker, one saw, and one very long day ahead.",
  caption: "ONE ROAD"
},
{
  seg: 2,
  set: "saw",
  sun: {"az": 150, "el": 55, "int": 2.4, "col": 16773840, "sky": 0x87CEEB},
  cam: {"p0": [1.1, 1.8, 5.2], "p1": [0.8, 1.05, 2.6], "t0": [2.0, 0.5, 0.45], "t1": [2.0, 0.5, 0.45], "fov": 46, "roll": 0.03},
  vo: "He kneels down and cuts the road open, right down the middle. Sparks fly. Dust everywhere. The road never saw it coming.",
  caption: "CUTTING THE ROAD",
  chars: [{"kind": "worker", "pose": "saw", "x": 2.45, "z": 0.15, "yaw": -0.9, "scale": 1.08, "expr0": {"brow": 2, "mouth": 0.2}, "expr": {"brow": -2, "mouth": 0.35}}]
},
{
  seg: 3,
  set: "interior",
  sun: {"az": 150, "el": 45, "int": 2.0, "col": 16773840, "sky": 0x87CEEB},
  cam: {"p0": [2.5, 1.6, 2.9], "p1": [1.5, 1.35, 1.8], "t0": [-0.15, 1.02, 0], "t1": [-0.15, 1.02, 0], "fov": 38, "roll": -0.02},
  vo: "Back in the car, he reaches for his coffee — and it spills all over the seat. Of course it does. It's that kind of day.",
  caption: "COFFEE DOWN",
  chars: [{"kind": "worker", "pose": "drive", "x": 0.05, "y": 0.5, "z": 0, "yaw": -1.5708, "scale": 1.1, "prop": "thermos", "propHand": "R", "expr0": {"brow": 0, "mouthCurve": 0.2}, "expr": {"brow": 5, "eye": 0.7, "mouth": 0.45, "mouthCurve": -0.5}}]
},
{
  seg: 4,
  set: "drive",
  sun: {"az": 270, "el": 10, "int": 1.7, "col": 16751178, "sky": 0xE87A2E, "disc": 0xFFB347, "discSize": 1.5, "discEl": 5},
  cam: {"p0": [11, 4.5, 5], "p1": [11, 4.5, -3], "t0": [0, 1.2, 2], "t1": [0, 1.2, -2], "fov": 48, "roll": 0.02},
  vo: "The sun goes down, the sky turns orange, and he just keeps driving. No rush. Nowhere to be.",
  caption: "SUNSET"
},
{
  seg: 5,
  set: "crash",
  sun: {"az": 90, "el": 5, "int": 0.05, "col": 8425664, "sky": 0x0E1B33, "amb": 0.30},
  cam: {"p0": [0, 1.40, 0.95], "p1": [0, 1.36, 0.75], "t0": [0, 1.02, -12], "t1": [0, 0.98, -12], "fov": 55, "roll": 0.0, "shakeAt": 0.72},
  vo: "Then night falls. The headlights cut through the dark — and the guardrail cuts through his car.",
  caption: "THE ROAD FIGHTS BACK",
  chars: [{"kind": "hands", "wheel": {"cx": 0, "cy": 1.00, "cz": -0.92, "r": 0.29}}]
}
];

export function segConfig(n) { return SEGMENTS[n - 1]; }
