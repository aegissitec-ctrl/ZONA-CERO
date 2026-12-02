import type { BurnBarrel, MapId, Obstacle, StreetLamp } from './types';

export interface CityMapInfo {
  id: MapId;
  name: string;
  subtitle: string;
}

export const MAP_CATALOG: CityMapInfo[] = [
  {
    id: 'intersection',
    name: 'Cruce Central',
    subtitle: 'Intersección urbana y barricadas',
  },
  {
    id: 'highway',
    name: 'Autopista Colapsada',
    subtitle: 'Tráilers abandonados y carriles rotos',
  },
  {
    id: 'hospital',
    name: 'Plaza del Hospital',
    subtitle: 'Patio de cuarentena y ambulancias',
  },
];

export interface CityMapData {
  id: MapId;
  name: string;
  width: number;
  height: number;
  playerSpawn: { x: number; y: number };
  obstacles: Obstacle[];
  barrels: BurnBarrel[];
  lamps: StreetLamp[];
  spawnZones: { x: number; y: number }[];
}

export function createCityMap(mapId: MapId = 'intersection'): CityMapData {
  if (mapId === 'highway') {
    return createHighwayMap();
  }
  if (mapId === 'hospital') {
    return createHospitalMap();
  }
  return createIntersectionMap();
}

function createIntersectionMap(): CityMapData {
  const width = 2200;
  const height = 1600;

  const obstacles: Obstacle[] = [
    { id: 'bld_nw', kind: 'building', x: 110, y: 100, w: 340, h: 250, blocksBullets: true },
    { id: 'bld_ne', kind: 'building', x: 1750, y: 100, w: 340, h: 250, blocksBullets: true },
    { id: 'bld_sw', kind: 'building', x: 110, y: 1250, w: 340, h: 250, blocksBullets: true },
    { id: 'bld_se', kind: 'building', x: 1750, y: 1250, w: 340, h: 250, blocksBullets: true },

    { id: 'bld_mid_n', kind: 'building', x: 930, y: 120, w: 340, h: 170, blocksBullets: true },
    { id: 'bld_mid_s', kind: 'building', x: 930, y: 1310, w: 340, h: 170, blocksBullets: true },
    { id: 'bld_mid_w', kind: 'building', x: 140, y: 650, w: 220, h: 300, blocksBullets: true },
    { id: 'bld_mid_e', kind: 'building', x: 1840, y: 650, w: 220, h: 300, blocksBullets: true },

    { id: 'car_1', kind: 'car_police', x: 670, y: 490, w: 96, h: 48, blocksBullets: true, color: '#1e293b' },
    { id: 'car_2', kind: 'car_taxi', x: 1420, y: 470, w: 94, h: 48, blocksBullets: true, color: '#ca8a04' },
    { id: 'car_3', kind: 'car_sedan', x: 650, y: 1060, w: 92, h: 48, blocksBullets: true, color: '#7f1d1d' },
    { id: 'car_4', kind: 'van_military', x: 1430, y: 1030, w: 120, h: 58, blocksBullets: true, color: '#3f4d36' },
    { id: 'car_5', kind: 'car_sedan', x: 520, y: 760, w: 48, h: 92, blocksBullets: true, color: '#475569' },
    { id: 'car_6', kind: 'car_taxi', x: 1620, y: 750, w: 48, h: 92, blocksBullets: true, color: '#a16207' },

    { id: 'bar_n', kind: 'barrier', x: 1020, y: 520, w: 160, h: 24, blocksBullets: false },
    { id: 'bar_s', kind: 'barrier', x: 1020, y: 1056, w: 160, h: 24, blocksBullets: false },
    { id: 'sand_w', kind: 'sandbags', x: 820, y: 740, w: 28, h: 120, blocksBullets: false },
    { id: 'sand_e', kind: 'sandbags', x: 1352, y: 740, w: 28, h: 120, blocksBullets: false },

    { id: 'rub_1', kind: 'rubble', x: 560, y: 260, w: 80, h: 58, blocksBullets: false },
    { id: 'rub_2', kind: 'rubble', x: 1560, y: 280, w: 86, h: 60, blocksBullets: false },
    { id: 'rub_3', kind: 'rubble', x: 540, y: 1280, w: 84, h: 64, blocksBullets: false },
    { id: 'rub_4', kind: 'rubble', x: 1560, y: 1260, w: 80, h: 60, blocksBullets: false },
  ];

  const barrels: BurnBarrel[] = [
    { x: 960, y: 555, radius: 14, phase: 0.2 },
    { x: 1240, y: 1045, radius: 14, phase: 1.7 },
    { x: 785, y: 890, radius: 14, phase: 3.1 },
    { x: 1415, y: 710, radius: 14, phase: 4.5 },
    { x: 615, y: 420, radius: 14, phase: 2.3 },
    { x: 1580, y: 1170, radius: 14, phase: 5.0 },
  ];

  const lamps: StreetLamp[] = [
    { x: 870, y: 430, radius: 220, flickerSpeed: 7.5, phase: 0.4, broken: false },
    { x: 1330, y: 430, radius: 220, flickerSpeed: 11.2, phase: 1.9, broken: true },
    { x: 870, y: 1170, radius: 220, flickerSpeed: 5.4, phase: 2.8, broken: false },
    { x: 1330, y: 1170, radius: 220, flickerSpeed: 9.1, phase: 0.9, broken: false },
    { x: 470, y: 610, radius: 200, flickerSpeed: 13.0, phase: 3.7, broken: true },
    { x: 1730, y: 990, radius: 200, flickerSpeed: 6.2, phase: 4.1, broken: false },
  ];

  const spawnZones = [
    { x: 710, y: 95 },
    { x: 1490, y: 95 },
    { x: 710, y: height - 95 },
    { x: 1490, y: height - 95 },
    { x: 95, y: 480 },
    { x: 95, y: 1120 },
    { x: width - 95, y: 480 },
    { x: width - 95, y: 1120 },
    { x: 520, y: 95 },
    { x: 1680, y: 95 },
    { x: 520, y: height - 95 },
    { x: 1680, y: height - 95 },
  ];

  return {
    id: 'intersection',
    name: 'Cruce Central',
    width,
    height,
    playerSpawn: { x: 1100, y: 800 },
    obstacles,
    barrels,
    lamps,
    spawnZones,
  };
}

function createHighwayMap(): CityMapData {
  const width = 2400;
  const height = 1500;

  const obstacles: Obstacle[] = [
    // Overpass parapet walls top & bottom with breaches
    { id: 'hw_wall_nw', kind: 'building', x: 80, y: 70, w: 620, h: 120, blocksBullets: true },
    { id: 'hw_wall_n', kind: 'building', x: 860, y: 70, w: 680, h: 120, blocksBullets: true },
    { id: 'hw_wall_ne', kind: 'building', x: 1700, y: 70, w: 620, h: 120, blocksBullets: true },
    { id: 'hw_wall_sw', kind: 'building', x: 80, y: 1310, w: 620, h: 120, blocksBullets: true },
    { id: 'hw_wall_s', kind: 'building', x: 860, y: 1310, w: 680, h: 120, blocksBullets: true },
    { id: 'hw_wall_se', kind: 'building', x: 1700, y: 1310, w: 620, h: 120, blocksBullets: true },

    // Wrecked semi-trucks & military trailers creating lanes
    { id: 'trk_1', kind: 'truck_trailer', x: 520, y: 360, w: 220, h: 66, blocksBullets: true, color: '#7c2d12' },
    { id: 'trk_2', kind: 'truck_trailer', x: 1580, y: 390, w: 230, h: 66, blocksBullets: true, color: '#334155' },
    { id: 'trk_3', kind: 'truck_trailer', x: 610, y: 1060, w: 220, h: 66, blocksBullets: true, color: '#3f3f46' },
    { id: 'trk_4', kind: 'truck_trailer', x: 1560, y: 1030, w: 220, h: 66, blocksBullets: true, color: '#1e3a8a' },

    // Abandoned cars & military checkpoints
    { id: 'hw_car_1', kind: 'car_police', x: 980, y: 490, w: 96, h: 48, blocksBullets: true, color: '#1e293b' },
    { id: 'hw_car_2', kind: 'car_taxi', x: 1360, y: 940, w: 94, h: 48, blocksBullets: true, color: '#ca8a04' },
    { id: 'hw_car_3', kind: 'van_military', x: 410, y: 710, w: 122, h: 58, blocksBullets: true, color: '#3f4d36' },
    { id: 'hw_car_4', kind: 'car_sedan', x: 1890, y: 720, w: 96, h: 48, blocksBullets: true, color: '#991b1b' },
    { id: 'hw_car_5', kind: 'car_sedan', x: 1120, y: 260, w: 92, h: 48, blocksBullets: true, color: '#475569' },
    { id: 'hw_car_6', kind: 'car_taxi', x: 1140, y: 1180, w: 92, h: 48, blocksBullets: true, color: '#a16207' },

    // Center highway median concrete dividers (leaving wide central lane clear around 1200, 750)
    { id: 'med_w', kind: 'barrier', x: 640, y: 738, w: 240, h: 24, blocksBullets: false },
    { id: 'med_e', kind: 'barrier', x: 1520, y: 738, w: 240, h: 24, blocksBullets: false },
    { id: 'hw_sand_n', kind: 'sandbags', x: 1140, y: 550, w: 120, h: 26, blocksBullets: false },
    { id: 'hw_sand_s', kind: 'sandbags', x: 1140, y: 920, w: 120, h: 26, blocksBullets: false },

    // Rubble collapses
    { id: 'hw_rub_1', kind: 'rubble', x: 830, y: 340, w: 92, h: 60, blocksBullets: false },
    { id: 'hw_rub_2', kind: 'rubble', x: 1480, y: 1120, w: 92, h: 60, blocksBullets: false },
  ];

  const barrels: BurnBarrel[] = [
    { x: 920, y: 690, radius: 14, phase: 0.5 },
    { x: 1480, y: 810, radius: 14, phase: 2.1 },
    { x: 740, y: 450, radius: 14, phase: 3.4 },
    { x: 1640, y: 490, radius: 14, phase: 4.8 },
    { x: 560, y: 990, radius: 14, phase: 1.2 },
    { x: 1820, y: 960, radius: 14, phase: 5.5 },
  ];

  const lamps: StreetLamp[] = [
    { x: 640, y: 230, radius: 220, flickerSpeed: 6.5, phase: 0.2, broken: false },
    { x: 1200, y: 230, radius: 220, flickerSpeed: 9.8, phase: 1.4, broken: true },
    { x: 1760, y: 230, radius: 220, flickerSpeed: 7.2, phase: 2.9, broken: false },
    { x: 640, y: 1260, radius: 220, flickerSpeed: 8.4, phase: 0.7, broken: true },
    { x: 1200, y: 1260, radius: 220, flickerSpeed: 5.9, phase: 3.2, broken: false },
    { x: 1760, y: 1260, radius: 220, flickerSpeed: 10.6, phase: 4.4, broken: false },
  ];

  const spawnZones = [
    { x: 100, y: 460 },
    { x: 100, y: 750 },
    { x: 100, y: 1040 },
    { x: width - 100, y: 460 },
    { x: width - 100, y: 750 },
    { x: width - 100, y: 1040 },
    { x: 780, y: 105 },
    { x: 1620, y: 105 },
    { x: 780, y: height - 105 },
    { x: 1620, y: height - 105 },
  ];

  return {
    id: 'highway',
    name: 'Autopista Colapsada',
    width,
    height,
    playerSpawn: { x: 1200, y: 750 },
    obstacles,
    barrels,
    lamps,
    spawnZones,
  };
}

function createHospitalMap(): CityMapData {
  const width = 2200;
  const height = 1700;

  const obstacles: Obstacle[] = [
    // Hospital complex perimeter wings
    { id: 'hosp_main_n', kind: 'building', x: 680, y: 110, w: 840, h: 200, blocksBullets: true },
    { id: 'hosp_wing_w', kind: 'building', x: 120, y: 420, w: 250, h: 860, blocksBullets: true },
    { id: 'hosp_wing_e', kind: 'building', x: 1830, y: 420, w: 250, h: 860, blocksBullets: true },
    { id: 'hosp_south_w', kind: 'building', x: 200, y: 1390, w: 560, h: 200, blocksBullets: true },
    { id: 'hosp_south_e', kind: 'building', x: 1440, y: 1390, w: 560, h: 200, blocksBullets: true },

    // Central triage monument offset to leave open spawn around (1100, 920)
    { id: 'hosp_monument', kind: 'monument', x: 1030, y: 650, w: 140, h: 140, blocksBullets: true },

    // Abandoned ambulances & military triage vehicles
    { id: 'amb_1', kind: 'car_ambulance', x: 640, y: 520, w: 108, h: 52, blocksBullets: true, color: '#e2e8f0' },
    { id: 'amb_2', kind: 'car_ambulance', x: 1450, y: 520, w: 108, h: 52, blocksBullets: true, color: '#e2e8f0' },
    { id: 'amb_3', kind: 'car_ambulance', x: 590, y: 1130, w: 108, h: 52, blocksBullets: true, color: '#e2e8f0' },
    { id: 'hosp_humvee', kind: 'van_military', x: 1460, y: 1120, w: 122, h: 58, blocksBullets: true, color: '#3f4d36' },
    { id: 'hosp_pol', kind: 'car_police', x: 1052, y: 1260, w: 96, h: 48, blocksBullets: true, color: '#1e293b' },

    // Quarantine sandbag rings & barriers
    { id: 'hosp_sand_w', kind: 'sandbags', x: 830, y: 840, w: 28, h: 150, blocksBullets: false },
    { id: 'hosp_sand_e', kind: 'sandbags', x: 1342, y: 840, w: 28, h: 150, blocksBullets: false },
    { id: 'hosp_bar_n', kind: 'barrier', x: 960, y: 470, w: 280, h: 24, blocksBullets: false },
    { id: 'hosp_bar_s', kind: 'barrier', x: 960, y: 1120, w: 280, h: 24, blocksBullets: false },

    // Courtyard rubble
    { id: 'hosp_rub_1', kind: 'rubble', x: 520, y: 800, w: 74, h: 74, blocksBullets: false },
    { id: 'hosp_rub_2', kind: 'rubble', x: 1610, y: 800, w: 74, h: 74, blocksBullets: false },
  ];

  const barrels: BurnBarrel[] = [
    { x: 920, y: 740, radius: 14, phase: 0.4 },
    { x: 1280, y: 740, radius: 14, phase: 1.9 },
    { x: 890, y: 1070, radius: 14, phase: 3.1 },
    { x: 1310, y: 1070, radius: 14, phase: 4.3 },
    { x: 560, y: 420, radius: 14, phase: 2.7 },
    { x: 1640, y: 420, radius: 14, phase: 5.1 },
  ];

  const lamps: StreetLamp[] = [
    { x: 780, y: 390, radius: 225, flickerSpeed: 6.1, phase: 0.3, broken: false },
    { x: 1420, y: 390, radius: 225, flickerSpeed: 10.2, phase: 2.1, broken: true },
    { x: 780, y: 1220, radius: 225, flickerSpeed: 7.8, phase: 1.5, broken: false },
    { x: 1420, y: 1220, radius: 225, flickerSpeed: 8.9, phase: 3.6, broken: false },
    { x: 1100, y: 860, radius: 250, flickerSpeed: 5.2, phase: 0.9, broken: false },
  ];

  const spawnZones = [
    { x: 480, y: 130 },
    { x: 1720, y: 130 },
    { x: 120, y: 220 },
    { x: width - 120, y: 220 },
    { x: 920, y: height - 110 },
    { x: 1280, y: height - 110 },
    { x: 1100, y: height - 110 },
    { x: 120, y: 1520 },
    { x: width - 120, y: 1520 },
    { x: 500, y: 360 },
    { x: 1700, y: 360 },
  ];

  return {
    id: 'hospital',
    name: 'Plaza del Hospital',
    width,
    height,
    playerSpawn: { x: 1100, y: 920 },
    obstacles,
    barrels,
    lamps,
    spawnZones,
  };
}
