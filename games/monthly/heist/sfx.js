// Ten Vaults: its sounds. How a line is read stands in ../sound.js, where the files come from in ../sfx/README.txt.
export const fx = {
  // locks
  pin: 'unlock-4 v.5 p1.1 t.2 r.08 + metalClick v.35 p1.3', pinbad: 'metalLatch v.55 p.8 + unlock-2 v.4 t.2 p.7', tick: 'tick_002 v.3 p1.3', clack: 'lever-1 v.6 r.1', key: 'mouseclick1 v.6 p1.1 + tick_001 v.25 p1.5', codebad: 'error_004 v.45 p.8', zap: 'electric-1 v.45 t.22 r.2 + impactGeneric_light#5 v.2',
  cut: 'sawing-1 v.35 t.3 p1.8 h900 r.1', cuffs: 'chain-3 v.6 + metalLatch v.6 d.18', bolt: 'impactMetal_heavy#5 v.7 p.75 + impactMetal_heavy#5 v.7 p.7 d.14 + impactMetal_heavy#5 v.75 p.66 d.28', vault: 'gate-2 v.8 p.62 t3 a.2 + impactMetal_heavy#5 v.6 p.5 + creak2 v.5 p.5 d.5',
  // doors, windows, boxes
  open: 'doorOpen_1/doorOpen_2 v.65 + creak1/creak3 v.35 p.9 d.1', shut: 'doorClose_1/doorClose_2/doorClose_3/doorClose_4 v.6', roll: 'gate-3 v.6 p1.1 t1.8', glass: 'impactGlass_heavy#5 v.9 + impactGlass_medium#5 v.6 p1.2 d.07 + impactGlass_light#5 v.4 d.24', crate: 'impactPlank_medium#5 v.8 p.85 + impactWood_heavy#5 v.6 d.06', vent: 'impactPlate_light#5 v.6 p.8 + impactPlate_light#5 v.4 p.7 d.12', lever: 'lever-2 v.7 p.75 + impactMetal_medium#5 v.55 p.7 d.05',
  // money
  cash: 'card-slide-#4 v.6 + card-fan-1/card-fan-2 v.5 p1.1 d.08', heavy: 'impactBell_heavy#5 v.16 p1.7 t.5 + impactMetal_medium#5 v.55 p.9', gemst: 'impactGlass_light#5 v.4 p1.5 + chime-1 v.2 p1.3 t.8', bankin: 'dropLeather v.9 + impactSoft_heavy#5 v.5 + handleCoins2 v.6 d.12', coin: 'handleCoins v.5 p1.3 t.4',
  // guards: breath, a word into the radio
  hm: 'gasp-1 v.28 p.72 t.4', what: 'gasp-2 v.42 p.78 + glitch_002 v.12 d.34', hey: 'gasp-2 v.7 p.95 + glitch_004 v.3 d.2', lost: 'breath-3 v.35 p.8 t1.1 + glitch_001 v.12 d1',
  alarm: 'alarm-1 v.5 + alarm-1 v.5 d.75 + alarm-1 v.5 d1.5', smoke: 'impactTin_medium#5 v.5 + spray-2 v.6 p.7 a.05', jam: 'electric-1 v.5 t.9 p.8 + computerNoise_002 v.2 t.8', dart: 'arrow-1/arrow-2 v.5 p1.4 + hiss-2 v.3 t.15', thump: 'impactSoft_heavy#5 v.9 p.85', power: 'lever-2 v.8 p.6 + lowDown v.5 d.05 + electric-1 v.4 t.35', lights: 'electric-1 v.22 t.12 + electric-1 v.22 t.12 d.2 + switch_003 v.4 d.42',
  paper: 'paper-1/paper-2/paper-4/paper-5 v.5', cloth: 'cloth1/cloth2/cloth3/cloth4 v.6', motor: 'car_start-1 v.7 p.9', soft: 'impactSoft_medium#5 v.22 p1.1', beat: 'heartbeat-1 v.7', spot: 'select_002 v.3', paint: 'impactWood_medium#5 v.4 p.9 + cloth4 v.5',
};
export const loops = { rain: 'rain-1 v.9', hum: 'fridge-2 v.7', sea: 'ocean_wave-1 v.7 w.4', wind: 'wind-4 v.9 w.3', works: 'generator-1 v.6 l1800 w.3', rails: 'traffic-2 v.8 l700 w.5', drill: 'drill-1 v.6 p.8', city: 'traffic-1 v.7 l2400 w.2' };
