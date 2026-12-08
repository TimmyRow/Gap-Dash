import Phaser from 'phaser';
import './style.css';
import { WIDTH, HEIGHT, PLAYER_Y, STEP, createRun, stepRun, difficulty, readBest, writeBest, clamp } from './simulation.js';

const $ = id => document.getElementById(id);
let storage;
try { storage = window.localStorage; } catch { storage = null; }
let best = readBest(storage);
let state = 'menu';
let run = createRun();
let accumulator = 0;
let bestAtStart = best;
let sound = false;
let audio;
let feedbackUntil = 0;
let scene;
let particles = [];
let trail = [];
let elapsed = 0;
const keys = new Set();
const input = { direction: 0, target: null };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scoreText = n => String(n).padStart(4, '0');
$('best').textContent = scoreText(best);

function tone(frequency, duration = .08, type = 'sine') {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .65, audio.currentTime + duration);
    gain.gain.setValueAtTime(.05, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(); oscillator.stop(audio.currentTime + duration);
  } catch { /* Sound is optional; gameplay continues without an audio device. */ }
}

function burst(x, y, color, count = 16) {
  if (reduced) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 30 + Math.random() * 160;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .55, color });
  }
}

function clearInput() { keys.clear(); input.direction = 0; input.target = null; }
function announce(text) { $('announcement').textContent = text; }
function begin() {
  if (!scene) return;
  if (state === 'paused') { resume(); return; }
  run = createRun(); accumulator = 0; trail = []; particles = []; bestAtStart = best; clearInput();
  state = 'playing'; $('overlay').hidden = true; $('pause').disabled = false; $('pause').innerHTML = 'Pause <kbd>P</kbd>';
  $('feedback').style.opacity = '0'; feedbackUntil = 0;
  $('status').textContent = 'FIND YOUR FIRST GAP'; $('arena').focus({ preventScroll: true });
  updateHud(); tone(440); announce('Run started. Steer through the gaps.');
}
function pause() {
  if (state !== 'playing') return;
  state = 'paused'; clearInput(); accumulator = 0;
  $('overlay').hidden = false; $('overlay').className = 'overlay paused';
  $('menu-kicker').textContent = 'TAKE A BREATHER'; $('menu-title').textContent = 'ON PAUSE.';
  $('menu-copy').textContent = 'Your next opening can wait.'; $('results').hidden = true;
  $('start').innerHTML = 'Keep going <span aria-hidden="true">▸</span>';
  $('menu-hint').textContent = 'Press P, Space, or Enter to resume'; $('pause').textContent = 'Resume';
  $('pause').setAttribute('aria-label', 'Resume game'); $('start').focus({ preventScroll: true }); announce('Game paused.');
}
function resume() {
  if (state !== 'paused') return;
  state = 'playing'; clearInput(); accumulator = 0; $('overlay').hidden = true;
  $('pause').innerHTML = 'Pause <kbd>P</kbd>'; $('pause').setAttribute('aria-label', 'Pause game');
  $('arena').focus({ preventScroll: true }); announce('Game resumed.');
}
function finish() {
  state = 'over'; clearInput(); $('pause').disabled = true;
  const record = run.score > bestAtStart;
  best = Math.max(best, run.score);
  const saved = writeBest(storage, best);
  $('best').textContent = scoreText(best);
  $('overlay').hidden = false; $('overlay').className = 'overlay end';
  $('menu-kicker').textContent = record ? 'A NEW PERSONAL BEST' : 'THAT WAS CLOSE';
  $('menu-title').innerHTML = 'ONE MORE<span>TRY<span class="title-dot">?</span></span>';
  $('menu-copy').textContent = record ? 'You found a little more room.' : run.cleared ? 'The next gap is yours.' : 'Line up with the opening before the wall arrives.';
  $('results').hidden = false; $('final-score').textContent = run.score; $('final-walls').textContent = run.cleared;
  $('start').innerHTML = 'Dash again <span aria-hidden="true">▸</span>';
  $('menu-hint').textContent = saved ? 'Best score saved on this device' : 'Storage unavailable — best kept for this session';
  $('status').textContent = 'EVERY GAP IS ANOTHER CHANCE'; $('start').focus({ preventScroll: true });
  announce(`Run over. ${run.score} points. ${run.cleared} walls cleared.${record ? ' New best score!' : ''}`);
}
function updateHud() {
  $('score').textContent = scoreText(run.score);
  const d = difficulty(run.time);
  $('pace-fill').style.width = `${5 + d.progress * 95}%`;
  $('level').textContent = run.time < 20 ? 'WARM UP' : run.time < 50 ? 'IN THE FLOW' : run.time < 85 ? 'TIGHT SPACES' : 'NO LIMITS';
}

class Arena extends Phaser.Scene {
  constructor() { super('Arena'); }
  create() {
    this.ink = this.add.graphics(); scene = this;
    $('loading').hidden = true;
    $('start').addEventListener('click', begin);
    $('pause').addEventListener('click', () => state === 'paused' ? resume() : pause());
    $('sound').addEventListener('click', () => { sound = !sound; $('sound').textContent = sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(sound)); tone(660); });
    document.addEventListener('keydown', event => {
      if (event.target instanceof HTMLButtonElement && (event.code === 'Enter' || event.code === 'Space')) return;
      if (['ArrowLeft','ArrowRight','Space','ArrowUp','ArrowDown'].includes(event.code)) event.preventDefault();
      if (event.repeat && ['Space','Enter','KeyP','Escape'].includes(event.code)) return;
      if (event.code === 'KeyP' || event.code === 'Escape') { state === 'paused' ? resume() : pause(); return; }
      if ((event.code === 'Space' || event.code === 'Enter') && state !== 'playing') { begin(); return; }
      if (state === 'playing') { keys.add(event.code); input.target = null; }
    });
    document.addEventListener('keyup', event => keys.delete(event.code));
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    const arena = $('arena');
    let pointerId = null;
    function setTarget(event) { const rect = arena.getBoundingClientRect(); input.target = clamp((event.clientX - rect.left) / rect.width * WIDTH, 0, WIDTH); }
    arena.addEventListener('pointerdown', event => {
      if (state !== 'playing' || event.target.closest('button')) return;
      pointerId = event.pointerId; arena.setPointerCapture(pointerId); setTarget(event); arena.focus({ preventScroll: true }); event.preventDefault();
    });
    arena.addEventListener('pointermove', event => { if (state === 'playing' && pointerId === event.pointerId) setTarget(event); });
    const release = event => { if (pointerId === event.pointerId) { pointerId = null; input.target = null; } };
    arena.addEventListener('pointerup', release); arena.addEventListener('pointercancel', release); arena.addEventListener('lostpointercapture', release);
  }
  update(_time, delta) {
    const dt = Math.min(delta / 1000, .05); elapsed += dt;
    if (state === 'playing') {
      input.direction = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      accumulator += dt;
      while (accumulator >= STEP && state === 'playing') {
        stepRun(run, input); accumulator -= STEP;
        for (const event of run.events) {
          if (event.type === 'crash') { tone(100, .25, 'triangle'); burst(run.x, PLAYER_Y, 0xff7d91, 28); finish(); }
          else {
            tone(event.perfect ? 880 : 550);
            burst(run.x, PLAYER_Y, event.perfect ? 0xd3fc6d : 0x7acfff, 10);
            $('feedback').textContent = event.perfect ? `PERFECT +15${event.streak > 1 ? ` · ${event.streak} IN A ROW` : ''}` : '+10 · CLEAR';
            $('feedback').style.opacity = '1'; feedbackUntil = elapsed + .85;
            $('status').textContent = `${run.cleared} WALL${run.cleared === 1 ? '' : 'S'} CLEARED`;
          }
        }
      }
      trail.push({ x: run.x, y: PLAYER_Y, life: .3 });
      updateHud();
    }
    if (feedbackUntil && elapsed > feedbackUntil) $('feedback').style.opacity = '0';
    if (state !== 'paused') {
      for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      particles = particles.filter(p => p.life > 0);
      for (const p of trail) { p.life -= dt; p.y += 85 * dt; }
      trail = trail.filter(p => p.life > 0);
    }
    this.draw();
  }
  draw() {
    const g = this.ink; g.clear();
    g.fillStyle(0x0d1421); g.fillRect(0,0,WIDTH,HEIGHT);
    const scroll = (state === 'playing' ? run.time * 45 : state === 'menu' && !reduced ? elapsed * 14 : run.time * 45) % 48;
    g.lineStyle(1,0x233249,.4);
    for (let x = 0; x <= WIDTH; x += 48) g.lineBetween(x,0,x,HEIGHT);
    for (let y = scroll; y < HEIGHT; y += 48) g.lineBetween(0,y,WIDTH,y);
    g.lineStyle(1,0x435370,.6); g.lineBetween(16,0,16,HEIGHT); g.lineBetween(WIDTH-16,0,WIDTH-16,HEIGHT);
    for (let y = (scroll * 2) % 96; y < HEIGHT; y += 96) { g.fillStyle(0x657591,.6); g.fillRect(5,y,3,16); g.fillRect(WIDTH-8,y,3,16); }
    const walls = state === 'menu' ? [{ y:125, center:320, gap:144, height:26 },{ y:520, center:155, gap:144, height:26 }] : run.walls;
    for (const w of walls) {
      const left = w.center-w.gap/2, right = w.center+w.gap/2;
      const danger = !w.passed && w.y > 490 && w.y < 630;
      const color = danger ? 0xa3b1ca : 0x566888;
      g.fillStyle(color,.12); g.fillRect(18,w.y+4,left-18,w.height+12); g.fillRect(right,w.y+4,WIDTH-right-18,w.height+12);
      g.fillStyle(color,w.passed ? .35 : 1); g.fillRoundedRect(18,w.y,left-18,w.height,4); g.fillRoundedRect(right,w.y,WIDTH-right-18,w.height,4);
      g.fillStyle(0xb4c3dc,w.passed ? .2 : .6); g.fillRect(20,w.y,left-22,2); g.fillRect(right+2,w.y,WIDTH-right-22,2);
      g.fillStyle(0xd3fc6d,w.passed ? .2 : .95); g.fillRect(left-4,w.y,4,w.height); g.fillRect(right,w.y,4,w.height);
      if (!w.passed) { g.lineStyle(1,0xd3fc6d,.25); g.strokeCircle(w.center,w.y+w.height/2,5); }
    }
    if (!reduced) for (const p of trail) { g.fillStyle(0xd3fc6d,p.life*.28); const size=14*p.life/.3; g.fillRoundedRect(p.x-size/2,p.y-size/2,size,size,3); }
    if (!run.dead || state === 'menu') {
      const x = state === 'menu' ? 240 : run.x;
      g.fillStyle(0xd3fc6d,.045); g.fillCircle(x,PLAYER_Y,34);
      g.fillStyle(0xd3fc6d,.09); g.fillRoundedRect(x-17,PLAYER_Y-17,34,34,9);
      g.fillStyle(0xd3fc6d); g.fillRoundedRect(x-11,PLAYER_Y-11,22,22,5);
      g.fillStyle(0xf3ffcc); g.fillRoundedRect(x-7,PLAYER_Y-8,14,5,2);
    }
    for (const p of particles) { g.fillStyle(p.color,p.life/.55); g.fillRect(p.x,p.y,3,3); }
  }
}

new Phaser.Game({ type: Phaser.CANVAS, parent:'game', width:WIDTH, height:HEIGHT, backgroundColor:'#0d1421', scene:Arena, banner:false, render:{antialias:true}, audio:{noAudio:true}, scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH} });

// A read-only view for development playtests; omitted from production builds.
if (import.meta.env.DEV) Object.defineProperty(window,'gapDashState',{get:()=>({state,x:run.x,score:run.score,time:run.time,cleared:run.cleared,walls:run.walls.map(w=>({...w}))})});
