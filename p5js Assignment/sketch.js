// =====================================================
// Bunny Drawing + Eye Tracking + Random Carrots Generation
// + Draggable Carrots + Ephemeral Mouse Trail
// Code details are gone through and studied 
// =====================================================

let carrots = [];                 // draggable carrots
let grabbedIndex = -1;            // index of grabbed carrot state
let grabOffset = { x: 0, y: 0 };  // mouse offset while dragging

// --- Mouse Trail (effect generates only on move) ---------------------------
let trailParticles = [];          // { x, y, birth, life }
const TRAIL_LIFE       = 380;     // ms; fast fade
const TRAIL_SIZE_START = 14;      // initial size
const TRAIL_SIZE_END   = 2;       // final size

function setup() {
  createCanvas(400, 400);
  noLoop();                       // draw only on events/animations
  createCarrots(5);               // spawn random carrots (avoid head area)
}

// --- Trail: spawn particle only when mouse moves/drags/presses -------------
function spawnTrail(x, y) {
  trailParticles.push({ x, y, birth: millis(), life: TRAIL_LIFE });
  loop();                         // ensure fade-out frames render
}

// --- Event Hooks (event-driven redraw; compatible with noLoop) -------------
function mouseMoved()  { spawnTrail(mouseX, mouseY); redraw(); }
function mouseDragged() {
  if (grabbedIndex !== -1) {
    const c = carrots[grabbedIndex];
    // Constrain() keeps the carrots in the frame
    c.x = constrain(mouseX - grabOffset.x, 10, width  - 10);
    c.y = constrain(mouseY - grabOffset.y, 10, height - 10);
  }
  spawnTrail(mouseX, mouseY);
  redraw();
}
function mousePressed() {
  // pick topmost carrot under cursor
  for (let i = carrots.length - 1; i >= 0; i--) {
    if (hitCarrot(mouseX, mouseY, carrots[i])) {
      grabbedIndex = i;
      // Offset prevents the center of the carrot from jumping to the position of the mouse pointer.
      grabOffset.x = mouseX - carrots[i].x;
      grabOffset.y = mouseY - carrots[i].y;
      break;
    }
  }
  spawnTrail(mouseX, mouseY);
  redraw();
}
function mouseReleased() { grabbedIndex = -1; redraw(); }

// ---------------------------------------------------------------------------
function draw() {
  background(50, 100, 256);

  // head at canvas center
  translate(width / 2, height / 2 + 40);

  // ears (fixed rotation)
  drawEar(-70, -150, -0.05);
  drawEar( 70, -150,  0.05);

  // face + features
  drawFace();
  drawEyes();
  drawNoseAndMouth();
  drawCheek();

  // UI layer: carrots and trail in screen coords
  resetMatrix();
  drawCarrotsLayer();
  updateAndDrawTrail();

  // stop looping when idle
  if (trailParticles.length === 0 && grabbedIndex === -1) noLoop();
}

// ================= Bunny Drawing ===========================================

function drawEar(x, y, rot) {
  push();
  translate(x, y);
  rotate(rot);
  fill(255); stroke(210); strokeWeight(2);
  ellipse(0, 0, 55, 140);         // outer
  noStroke(); fill(255, 210, 220);
  ellipse(0, 5, 25, 110);         // inner
  pop();
}

function drawFace() {
  fill(255); stroke(210); strokeWeight(2);
  ellipse(0, 0, 220, 240);
}

// keep pupil inside sclera (ellipse constraint)
function offsetInEllipse(cx, cy, a, b, margin = 6) {
  const vx = mouseX - cx, vy = mouseY - cy;
  const th = atan2(vy, vx);
  const r  = sqrt(vx * vx + vy * vy);
  const rMax = (a * b) / sqrt(sq(b * cos(th)) + sq(a * sin(th))) - margin;
  const rr = max(0, min(r, rMax));
  return createVector(rr * cos(th), rr * sin(th));
}

function drawEyes() {
  const eyeY  = -25, eyeDX = 40;
  const eyeW  = 22, eyeH  = 30, pupilR = 5;

  // local centers
  const Lx = -eyeDX, Ly = eyeY;
  const Rx =  eyeDX, Ry = eyeY;

  // screen centers (compare with mouse)
  const worldLx = width/2  + Lx, worldLy = height/2 + 40 + Ly;
  const worldRx = width/2  + Rx, worldRy = height/2 + 40 + Ry;

  // sclera
  fill(246);
  ellipse(Lx, Ly, eyeW + 6, eyeH + 6);
  ellipse(Rx, Ry, eyeW + 6, eyeH + 6);

  // ellipse half-axes
  const a = (eyeW + 6) / 2, b = (eyeH + 6) / 2;

  // constrained pupil offset
  const offL = offsetInEllipse(worldLx, worldLy, a, b, pupilR + 2);
  const offR = offsetInEllipse(worldRx, worldRy, a, b, pupilR + 2);

  // pupils + highlights
  fill(30);
  circle(Lx + offL.x, Ly + offL.y, pupilR * 2);
  circle(Rx + offR.x, Ry + offR.y, pupilR * 2);
  fill(255);
  circle(Lx + offL.x - 3, Ly + offL.y - 4, 3);
  circle(Rx + offR.x - 3, Ry + offR.y - 4, 3);
}

function drawNoseAndMouth() {
  const y = 10;

  // mouth
  stroke(185, 140, 150); strokeWeight(2); noFill();
  beginShape(); vertex(0, 9 + y);    bezierVertex(0, 25 + y, -12, 20 + y, -12, 10 + y); endShape();
  beginShape(); vertex(0, 9 + y);    bezierVertex(0, 25 + y,  12, 20 + y,  12, 10 + y); endShape();

  // nose
  push(); noStroke(); fill(255, 150, 160);
  beginShape();
  vertex(0, 0 + y);
  bezierVertex(-10, 6 + y, -2, 13 + y, 0, 9 + y);
  bezierVertex(  2,13 + y, 10,  6 + y, 0, 0 + y);
  endShape(CLOSE);
  pop();
}

function drawCheek() {
  noStroke(); fill(255, 170, 180, 120);
  ellipse(-70, 15, 35, 18);
  ellipse( 70, 15, 35, 18);
}

// ================= Draggable Carrots ========================================

function createCarrots(n = 5) {
  carrots = [];
  for (let i = 0; i < n; i++) {
    const p = randomCarrotPosAvoidingHead();
    carrots.push({ x: p.x, y: p.y, s: random(0.45, 0.7), rot: random(-PI/6, PI/6) });
  }
}

function randomCarrotPosAvoidingHead() {
  const cx = width/2, cy = height/2 + 40;
  let x, y, tries = 0;
  do {
    x = random(20, width  - 20);
    y = random(20, height - 20);
    tries++;
  } while (dist(x, y, cx, cy) < 140 && tries < 100);
  return { x, y };
}

function drawCarrotAt(x, y, s = 0.5, rot = 0) {
  push();
  translate(x, y); rotate(rot); scale(s);
  noStroke();
  fill(255, 140, 80);              // body
  triangle(-12, -16, 12, -16, 0, 20);
  fill(80, 170, 100);              // leaf
  rect(-4, -24, 8, 10, 3);
  pop();
}

function hitCarrot(mx, my, c) {
  const r = 22 * c.s;              // circle approx
  return dist(mx, my, c.x, c.y) <= r;
}

function drawCarrotsLayer() {
  for (let i = 0; i < carrots.length; i++) {
    const c = carrots[i];
    drawCarrotAt(c.x, c.y, (i === grabbedIndex) ? c.s * 1.20 : c.s, c.rot);
  }
}

// ================= Ephemeral Mouse Trail ====================================

// Algorithm: Colors are generated when mouse moves and gradually disappear at where it's at
function updateAndDrawTrail() {
  push(); noStroke();
  colorMode(HSB, 360, 100, 100, 100);

  const now = millis();
  const alive = [];
  for (let i = 0; i < trailParticles.length; i++) {
    const p   = trailParticles[i];
    const age = now - p.birth;
    if (age < p.life) {
      const k     = 1.0 - age / p.life;                          // 1→0
      const size  = lerp(TRAIL_SIZE_END, TRAIL_SIZE_START, k);    // shrink
      const alpha = 20 + 70 * k;                                  // fade
      const hue   = (p.birth / 8) % 360;                          // color

      fill(hue, 80, 100, alpha);
      circle(p.x, p.y, size);
      alive.push(p);
    }
  }
  trailParticles = alive;

  colorMode(RGB, 255, 255, 255, 255);
  pop();
}
