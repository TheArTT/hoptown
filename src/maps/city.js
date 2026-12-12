import { createKit, buildNav, mirrorList } from '../mapkit.js';
import { supplies } from './supplies.js';

export const info = {
  id: 'city', name: 'METRO HEIGHTS', size: 'LARGE',
  blurb: 'Climb eleven floors, cross three skybridges and search ten furnished buildings for supplies.',
  tags: ['APARTMENTS', 'SKYBRIDGES', 'PICKUPS'],
};

const H = 3.5;
const bridges = [3, 7, 10]; // zero-based floor indices
const blocks = [
  [-21, 0, 11, 'whitewash'], [-34, -28, 3, 'brick'], [-11, -28, 1, 'sidingA'],
  [12, -28, 5, 'sandstone'], [35, -28, 2, 'sidingB'],
];

// Seven-segment landing signs facing the ascending stairs.
function sign(B, x, y, z, floor, color) {
  const digits = String(floor).padStart(2, '0');
  B.visual([x - 1, y + 1, z - 0.05], [x + 1, y + 2.65, z], 'truss');
  const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  const strokes = [[0, 1, .6, .1], [.5, .5, .1, .5], [.5, 0, .1, .5], [0, 0, .6, .1],
    [0, 0, .1, .5], [0, .5, .1, .5], [0, .5, .6, .1]];
  for (let i = 0; i < 2; i++) {
    for (const key of segments[digits[i]]) {
      const [u, v, w, h] = strokes[key.charCodeAt(0) - 97];
      const right = x + .7 - i * .8 - u, bottom = y + 1.28 + v;
      B.visual([right - w, bottom, z - .08], [right, bottom + h, z - .05], color);
    }
  }
}

function residence(K, block, half, links, healthSpots, blinkSpots) {
  const { B } = K;
  const [x, z, count, facade] = block;
  const accent = B.rot ? 'paintB' : 'paintA';
  const trim = B.rot ? 'contB' : 'contA';
  const tower = count === 11;
  const id = f => 'a_block' + x + '_' + f + '_';
  for (let f = 0; f < count; f++) {
    const y = H * f, top = y + H - .25;
    const point = (u, v, w) => [x + u, y + v, z + w];
    const box = (a, b, mat) => B.box(point(...a), point(...b), mat);
    const detail = (a, b, mat) => B.visual(point(...a), point(...b), mat);
    const finish = f % 2 ? 'interior' : 'pallet';

    // Split the slab around the stairwell. Each flight starts above the previous one.
    if (f) {
      box([-9, -.25, -9], [9, 0, -3.5], finish);
      box([-9, -.25, 3.5], [9, 0, 9], finish);
      box([-5, -.25, -3.5], [9, 0, 3.5], finish);
      box([-9, -.25, -3.5], [-8, 0, 3.5], finish);
    } else detail([-9, .001, -9], [9, .018, 9], finish);
    if (f + 1 < count) K.stairs(x - 8, z - 3.5, 3, '+z', 14, .25, .5, y, 'slab', .5);
    if (f && f === count - 1) box([-8.6, 0, -3.7], [-5, 1, -3.5], 'truss');
    if (count > 1) {
      box([-5, 0, -3.5], [-4.75, 3.25, 3.5], 'shellconc');
      detail([-4.75, 1, -3.5], [-4.71, 1.35, 3.5], accent);
      sign(B, x - 6.5, y, z + 8.6, f + 1, 'lamp');
    }

    // Street doors, window bays, balcony and the three tower connections.
    const opening = (c, door) => [c - 1.8, c + 1.8, y + (door ? 0 : .98), y + 2.8];
    for (const t of [-9, 8.6]) {
      K.wall('x', z + t, z + t + .4, x - 9, x + 9, y, top,
        [opening(x - 1.5, !f), opening(x + 5, t > 0 && f > 0)], facade);
      detail([-9.1, 3, t - .11], [9.1, 3.25, t + .51], trim);
    }
    K.wall('z', x + 8.6, x + 9, z - 8.6, z + 8.6, y, top,
      [opening(z - 5.4), opening(z, !f || (tower && bridges.includes(f))), opening(z + 5.4)], facade);
    K.wall('z', x - 9, x - 8.6, z - 8.6, z + 8.6, y, top,
      [opening(z - 5.5), opening(z + 5.5, !f)], facade);
    detail([9, 3, -9], [9.12, 3.25, 9], trim);
    detail([-9.12, 0, -2], [-9, 3.5, 2], trim);
    for (const u of [-8.8, 1.4, 8.4]) detail([u, 0, 9], [u + .35, 3.5, 9.2], 'truss');
    if (f) {
      box([2, -.23, 9], [8, 0, 11], 'concrete');
      box([2, 0, 10.8], [8, .95, 11], trim);
      for (const u of [2, 7.8]) box([u, 0, 9], [u + .2, .95, 10.8], 'truss');
      detail([2, .95, 10.8], [8, 1.03, 11], 'white');
    } else {
      detail([-4, 2.84, 9], [1, 3, 10.6], accent);
      detail([-3, 2.8, 9.2], [0, 2.84, 9.4], 'lamp');
    }

    // Split bedroom and living room with a central passage, kitchenette and artwork.
    for (const w of [-8.6, 2]) box([.5, 0, w], [.8, 3.25, w + 6.6], 'drywall');
    box([1, 0, -2.4], [6, 3.25, -2.1], 'drywall');
    detail([2, 1.2, -2.1], [5, 2.75, -2.04], 'truss');
    detail([2.12, 1.32, -2.04], [4.88, 2.63, -2], f % 2 ? 'glass' : 'orange');
    box([1, 0, -8], [4.5, .52, -4.5], 'wood');
    detail([1, .52, -8], [4.5, .68, -4.5], 'white');
    detail([1, .68, -6.8], [4.5, .77, -4.5], trim);
    for (const u of [1.3, 3]) detail([u, .68, -7.9], [u + 1.2, .9, -7.1], 'cream');
    box([1, 0, 3], [2.6, .62, 7], f % 2 ? 'canvasBlue' : 'canvasRed');
    box([1, .62, 3], [1.4, 1.28, 7], trim);
    for (const w of [3, 6.6]) detail([1.4, .62, w], [2.6, .95, w + .4], trim);
    detail([3, .02, 2.6], [7, .032, 6], f % 2 ? 'cloth' : 'sandbag');
    box([6.9, 0, 2.5], [8.5, .8, 4.6], 'wood');
    detail([7.9, .8, 2.5], [8.05, 2.1, 4.6], 'dark');
    box([-8, 0, 7.2], [-4.5, 1.05, 8.55], 'wood');
    detail([-8, 1.05, 7.2], [-4.5, 1.13, 8.55], 'steel');
    for (let u = -7.95; u < -4.6; u += .86) {
      detail([u, .1, 7.16], [u + .81, .96, 7.2], 'cream');
      detail([u + .22, .76, 7.12], [u + .59, .83, 7.16], 'dark');
    }
    detail([-5.6, 1.13, 7.4], [-4.7, 1.15, 8.3], 'truss');
    detail([-5.25, 1.15, 8.24], [-5.16, 1.57, 8.33], 'steel');
    detail([-5.25, 1.49, 7.9], [-5.16, 1.57, 8.3], 'steel');
    // Colour-coded corridor, framed cityscape and a planter beside the balcony.
    for (const w of [-8.6, 2]) {
      detail([.45, 0, w], [.5, .17, w + 6.6], 'truss');
      detail([.44, 2.6, w], [.5, 2.83, w + 6.6], accent);
    }
    detail([.4, 1.15, 3.4], [.5, 2.4, 6.4], 'truss');
    detail([.38, 1.23, 3.48], [.4, 2.32, 6.32], f % 2 ? 'orange' : 'blueTrim');
    for (let i = 0; i < 7; i++) {
      const w = 3.52 + i * .4;
      detail([.36, 1.23, w], [.38, 1.48 + ((i + f) * 3 % 7) * .1, w + .36], 'dark');
    }
    box([7, 0, 7], [8, .7, 8], 'terracotta');
    detail([6.92, .7, 6.92], [8.08, 1.4, 8.08], 'hedge');
    detail([7.23, 1.4, 7.23], [7.77, 1.8, 7.77], 'veg');
    detail([-2, 3.16, -2], [-1.6, 3.25, 2], 'lamp');
    detail([4, 3.16, 3], [5, 3.25, 4], 'lamp');

    if (!B.rot) {
      const node = (name, u, w) => { half[id(f) + name] = point(u, 0, w); };
      node('low', -6.5, -5.5); node('high', -6.5, 5.5);
      node('entry', -1.5, -5.5); node('hall', -1.5, 0); node('exit', -1.5, 5.5);
      node('lounge', 5, 0); node('balcony', 5, 5); node('door', 7.3, 0); node('bed', 7.3, -5.5);
      if (f) links.push([id(f - 1) + 'low', id(f) + 'high']);
      if (tower || f === count - 1) {
        (f % 2 ? blinkSpots : healthSpots).push(f % 2 ? point(-2, 0, -4) : point(5, 0, 4));
      }
    }
  }
  const roof = count * H;
  B.box([x - 9.2, roof - .25, z - 9.2], [x + 9.2, roof, z + 9.2], 'roofsheet');
  for (const u of [-6, -2]) {
    B.box([x + u, roof, z - 3], [x + u + 3, roof + 1.6, z], 'corrugated');
    for (let i = 0; i < 5; i++) B.visual([x + u + .3, roof + .2 + i * .25, z],
      [x + u + 2.7, roof + .34 + i * .25, z + .04], 'dark');
  }
  if (tower) {
    B.visual([x + 4, roof, z - 5], [x + 4.3, roof + 7, z - 4.7], 'steel');
    B.visual([x + 3.9, roof + 7, z - 5.1], [x + 4.4, roof + 7.5, z - 4.6], 'targetRed');
  }
}

function streets(K) {
  const { B } = K;
  const paint = B.rot ? 'paintB' : 'paintA';
  B.visual([-50, .001, -18], [50, .012, -11], 'asphalt');
  B.visual([-50, .001, -46], [50, .012, -39], 'asphalt');
  for (const z of [-42.5, -14.5]) {
    for (let x = -49; x < 49; x += 5) B.visual([x, .014, z], [x + 2.5, .026, z + .12], 'hazard');
    for (const x of [-24, 0, 23]) {
      for (let i = -3; i <= 3; i++) B.visual([x - 1.5, .03, z + i - .2], [x + 1.5, .04, z + i + .2], 'white');
    }
  }
  B.visual([-6, .001, -11], [6, .012, 0], 'asphalt');
  for (const z of [-10, -5]) B.visual([-.1, .014, z], [.1, .025, z + 2.5], 'hazard');
  K.truck(-4, -39.8, 'metal', B.rot ? 'carBlue' : 'truckRed');
  K.car([-15, 0, -17.6], [-10, 0, -15.4], 'x', 'carYellow');
  K.car([31, 0, -13.7], [36, 0, -11.5], 'x', 'carBlue');
  K.car([-5.6, 0, -9], [-3.4, 0, -4], 'z', 'truckRed');
  K.car([16, 0, -44], [21, 0, -41.8], 'x', 'white');
  // Covered bus stops and route boards.
  B.box([12, 0, -18.6], [19, 2.9, -18.35], 'glass');
  B.box([11.8, 2.9, -18.7], [19.2, 3.2, -16.6], paint);
  B.box([13, 0, -18.35], [18, .6, -17.5], 'wood');
  for (const x of [12, 18.7]) B.box([x, 0, -17.2], [x + .3, 2.9, -16.9], 'truss');
  B.visual([15, 1, -18.35], [17, 2.6, -18.31], 'white');
  for (let i = 0; i < 4; i++) B.visual([15.2, 1.2 + i * .35, -18.31], [16.8, 1.35 + i * .35, -18.28], paint);
  for (const [x, z] of [[-40, -8], [-35, 7], [-8, -6], [8, -8], [24, -24], [-22, -31], [43, -46]]) {
    B.box([x - 1.25, 0, z - 1.25], [x + 1.25, .8, z + 1.25], 'brick');
    B.visual([x - 1.2, .8, z - 1.2], [x + 1.2, 1, z + 1.2], 'hedge');
    K.tree([x, 1, z], 3.6);
  }
  for (const x of [-45, -26, -7, 7, 26, 45]) {
    B.box([x, 0, -10.9], [x + .22, 5.6, -10.68], 'truss');
    B.visual([x, 5.4, -13], [x + .22, 5.6, -10.8], 'truss');
    B.visual([x - .2, 5.25, -13], [x + .42, 5.4, -12], 'lamp');
  }
  for (const [x, z] of [[-47, -4], [-37, -4], [-33, 2], [20, -11], [-5, -25], [27, -40]]) {
    B.box([x, 0, z], [x + 2.6, 1.3, z + 1.3], 'crate');
    B.box([x, 1.3, z], [x + 1.3, 2.6, z + 1.3], 'crate');
  }
  for (const x of [-43, -37]) B.visual([x, .001, -3], [x + .2, .02, 3], paint);
  for (const z of [-3, 3]) B.visual([-43, .001, z], [-37, .02, z + .2], paint);
}

export function build(world, scene) {
  const K = createKit(world), { B } = K;
  const half = {}, centre = {}, links = [];
  const healthSpots = [[-46, 0, -12]], blinkSpots = [[-23, 0, -14], [9, 0, -2]];
  B.box([-50, -.5, -48], [50, 0, 48], 'slab');
  K.perimeter(50, 48, 70, 'brick', 2.6);
  K.scenery({ ix: 50, iz: 48, tall: true, flatRoof: true, bodies: ['brick', 'corrugated', 'whitewash'] });
  for (const rot of [0, 2]) {
    B.rot = rot;
    for (const block of blocks) residence(K, block, half, links, healthSpots, blinkSpots);
    streets(K);
  }
  B.rot = 0;
  for (const f of bridges) {
    const y = f * H;
    B.box([-12, y - .32, -2], [12, y, 2], 'metal');
    for (const z of [-2, 1.8]) {
      B.box([-12, y, z], [12, y + .98, z + .2], 'truss');
      B.visual([-12, y + .98, z], [12, y + 1.06, z + .2], 'hazard');
      for (let x = -11; x <= 11; x += 2) B.visual([x, y - .26, z - .05], [x + .18, y + .98, z + .25], 'steel');
    }
    centre['bridge' + f] = [0, y, 0];
    half['a_walk' + f] = [-8, y, 0];
  }
  function row(z, xs) {
    for (const x of xs) half['a_road' + z + '_' + x] = [x, 0, z];
  }
  row(-44, [-47, -36, -25, -15, -7, 0, 8, 14, 25, 36, 47]);
  row(-39, [-47, -36, -23, -12.5, -6, 6, 10.5, 24, 33.5, 47]);
  row(-28, [-47, -23, 0, 24, 47]);
  row(-22, [-47, -23, 0, 24, 47]);
  row(-15, [-47, -35.5, -23, -17, -7, 0, 10.5, 22.5, 33.5, 47]);
  row(-7, [-47, -34, -10, 0, 5, 32, 44]);
  half.a_site = [-40, 0, 0];
  half.a_side = [-33, 0, 5.5];
  half.a_street = [-9, 0, 0];
  centre.crossing = [0, 0, 0];
  const afkSpawns = K.afkBox(57);
  const { group, padRings } = K.finalize(scene);
  const nav = buildNav(world, { half, centre, links, maxLink: 14 });
  const pickups = supplies(group, { healthSpots: mirrorList(healthSpots), blinkSpots: mirrorList(blinkSpots) });
  const north = [-9, -6, -3, 0, 3, 6, 9].map(x => [x, 0, -45]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  return {
    group, padRings, nav, pickups, afkSpawns, floorHeight: H,
    spawns: mirrorList([...north, [-47, 0, -22], [24, 0, -28], [-16, 14, 0], [-16, 31.5, 0], [17, 7, -28]]),
    teamSpawns: { A: north, B: south }, flags: { A: [0, 0, -45], B: [0, 0, 45] },
    plant: { attack: north, defend: south, sites: [
      { id: 'A', min: [-43, -.1, -3], max: [-37, 2, 3], mark: [-40, 0, 0] },
      { id: 'B', min: [37, -.1, -3], max: [43, 2, 3], mark: [40, 0, 0] },
    ] },
    bounds: { minY: -15 }, mmBounds: { minX: -50, maxX: 50, minZ: -48, maxZ: 48 },
    env: { top: '#468ace', mid: '#afd3ef', bot: '#ffe3bb', fog: '#dbe4ed',
      hemiSky: '#fff5ee', hemiGround: '#bbbdcf', sun: '#ffebcd', sunI: 2.3,
      ambient: 'motes', dust: '#fff1ce', cloud: '#fff7ed' },
    preview: { radius: 68, height: 36 },
  };
}
