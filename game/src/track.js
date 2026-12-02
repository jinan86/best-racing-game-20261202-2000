// track.js — Ember Ridge Circuit: the closed-loop centreline, its samples and
// the geometry every other file uses (nearest point, lap progress, off-track).
// The circuit is a closed Catmull-Rom spline through control points that give it
// a long bottom straight, a right-hand hairpin, a top sweeper and a tight chicane.
(function () {
  'use strict';

  // Control points, clockwise, starting on the bottom straight where the
  // start/finish line sits. Canvas is 1280 x 720.
  var CONTROL = [
    [640, 612], [900, 612], [1075, 560], [1140, 430], [1065, 305],
    [905, 225], [700, 140], [480, 132], [305, 180], [225, 300],
    [140, 425], [180, 545], [360, 600]
  ];

  var SAMPLES_PER_SEGMENT = 64;
  var TRACK_HALF_WIDTH = 46;
  var ROAD_HALF_WIDTH = 40;

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  function buildSamples() {
    var pts = [];
    var n = CONTROL.length;
    for (var s = 0; s < n; s++) {
      var p0 = CONTROL[(s - 1 + n) % n];
      var p1 = CONTROL[s];
      var p2 = CONTROL[(s + 1) % n];
      var p3 = CONTROL[(s + 2) % n];
      for (var k = 0; k < SAMPLES_PER_SEGMENT; k++) {
        pts.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
      }
    }
    // Cumulative distance along the loop, and heading at each sample.
    var dist = [0];
    var total = 0;
    for (var i = 1; i <= pts.length; i++) {
      var a = pts[i - 1], b = pts[i % pts.length];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
      dist.push(total);
    }
    var heading = [];
    for (var j = 0; j < pts.length; j++) {
      var prev = pts[(j - 1 + pts.length) % pts.length];
      var next = pts[(j + 1) % pts.length];
      heading.push(Math.atan2(next[1] - prev[1], next[0] - prev[0]));
    }
    return { points: pts, dist: dist, total: total, heading: heading, count: pts.length };
  }

  var SAMPLES = buildSamples();

  // Nearest sample to (x, y), searching a window around `hint` so the search
  // stays cheap and never jumps across the loop. Returns { index, distance }.
  function nearestSample(x, y, hint) {
    var count = SAMPLES.count;
    var best = -1, bestD = Infinity;
    var start = (typeof hint === 'number') ? hint : 0;
    var span = (typeof hint === 'number') ? 90 : count;
    for (var k = 0; k < span; k++) {
      var i = (start + k) % count;
      var p = SAMPLES.points[i];
      var dx = p[0] - x, dy = p[1] - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, distance: Math.sqrt(bestD) };
  }

  // Distance along the loop (0..total) for a sample index.
  function distanceAt(index) {
    return SAMPLES.dist[index];
  }

  // A point on the centreline `ahead` px past sample `index`, plus its heading.
  function pointAhead(index, ahead) {
    var d = SAMPLES.dist[index] + ahead;
    if (d >= SAMPLES.total) d -= SAMPLES.total;
    // Binary search the sample whose cumulative distance first exceeds d.
    var lo = 0, hi = SAMPLES.count;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (SAMPLES.dist[mid] < d) lo = mid + 1; else hi = mid;
    }
    var i = lo % SAMPLES.count;
    return { x: SAMPLES.points[i][0], y: SAMPLES.points[i][1], heading: SAMPLES.heading[i], index: i };
  }

  window.EmberTrack = {
    CONTROL: CONTROL,
    SAMPLES: SAMPLES,
    TRACK_HALF_WIDTH: TRACK_HALF_WIDTH,
    ROAD_HALF_WIDTH: ROAD_HALF_WIDTH,
    nearestSample: nearestSample,
    distanceAt: distanceAt,
    pointAhead: pointAhead
  };
})();
