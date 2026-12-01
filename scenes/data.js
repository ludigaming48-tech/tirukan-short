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
  cam: {"p0": [0, 15, 15], "p1": [0, 9, 7], "t0": [0, 0.5, -8], "t1": [0, 0, -14], "fov": 55, "roll": 0.0},
  vo: "Look at this road. Straight, quiet, nothing for miles. One worker, one saw, and one very long day ahead.",
  caption: "ONE ROAD"
},
{
  seg: 2,
  set: "saw",
  sun: {"az": 150, "el": 55, "int": 2.4, "col": 16773840, "sky": 0x87CEEB},
  cam: {"p0": [9, 1.9, 8], "p1": [6.2, 1.5, 5.2], "t0": [1.8, 0.7, 0.3], "t1": [1.8, 0.6, 0.3], "fov": 46, "roll": 0.03},
  vo: "He kneels down and cuts the road open, right down the middle. Sparks fly. Dust everywhere. The road never saw it coming.",
  caption: "CUTTING THE ROAD",
  chars: [{"kind": "worker", "pose": "saw", "x": 2.4, "z": 0.2, "scale": 0.85, "expr0": {"brow": 2, "mouth": 0.2}, "expr": {"brow": -2, "mouth": 0.35}}]
},
{
  seg: 3,
  set: "interior",
  sun: {"az": 150, "el": 45, "int": 2.0, "col": 16773840, "sky": 0x87CEEB},
  cam: {"p0": [4.6, 1.8, 4.6], "p1": [3.8, 1.7, 3.6], "t0": [0, 1.1, 0], "t1": [0, 1.1, 0], "fov": 42, "roll": -0.02},
  vo: "Back in the car, he reaches for his coffee — and it spills all over the seat. Of course it does. It's that kind of day.",
  caption: "COFFEE DOWN",
  chars: [{"kind": "worker", "pose": "drive", "x": 0, "y": 0.28, "z": 0, "scale": 0.95, "prop": "thermos", "expr0": {"brow": 0, "mouthCurve": 0.2}, "expr": {"brow": 5, "eye": 0.7, "mouth": 0.45, "mouthCurve": -0.5}}]
},
{
  seg: 4,
  set: "drive",
  sun: {"az": 270, "el": 10, "int": 1.7, "col": 16751178, "sky": 0xE87A2E, "discSize": 1.5, "discEl": 5},
  cam: {"p0": [11, 4.5, 5], "p1": [11, 4.5, -3], "t0": [0, 1.2, 2], "t1": [0, 1.2, -2], "fov": 48, "roll": 0.02},
  vo: "The sun goes down, the sky turns orange, and he just keeps driving. No rush. Nowhere to be.",
  caption: "SUNSET"
},
{
  seg: 5,
  set: "crash",
  sun: {"az": 90, "el": 5, "int": 0.05, "col": 8425664, "sky": 0x0E1B33, "amb": 0.22},
  cam: {"p0": [3.5, 6.5, 15.5], "p1": [3, 5, 11.5], "t0": [0.5, 1, -1], "t1": [0.5, 1, -1], "fov": 50, "roll": 0.0, "shakeAt": 0.72},
  vo: "Then night falls. The headlights cut through the dark — and the guardrail cuts through his car.",
  caption: "THE ROAD FIGHTS BACK"
}
];

export function segConfig(n) { return SEGMENTS[n - 1]; }
