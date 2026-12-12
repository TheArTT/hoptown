// Map registry.
import * as maple from './maple.js';
import * as sunstone from './sunstone.js';
import * as drill from './drill.js';
import * as saltworks from './saltworks.js';
import * as glasshouse from './glasshouse.js';
import * as switchyard from './switchyard.js';
import * as oasis from './oasis.js';
import * as summit from './summit.js';
import * as pier from './pier.js';
import * as city from './city.js';
import { STAIR_LOG } from '../mapkit.js';

export const MAPS = { maple, sunstone, drill, saltworks, glasshouse, switchyard, oasis, summit, pier, city };
export const MAP_LIST = Object.values(MAPS).map(map => map.info);

export function buildMap(id, world, scene) {
  const m = MAPS[id] || MAPS.maple;
  STAIR_LOG.length = 0;
  const built = m.build(world, scene);
  built.stairs = STAIR_LOG.slice();
  built.id = m.info.id; built.info = m.info;
  return built;
}

// maps that have plant sites (the first is the default for plant & defuse)
export const PLANT_MAPS = ['saltworks', 'sunstone', 'switchyard', 'oasis', 'summit', 'pier', 'city'];
