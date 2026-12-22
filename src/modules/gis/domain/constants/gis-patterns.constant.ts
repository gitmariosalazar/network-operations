export const HYDRAULIC_GIS_PATTERNS = {
  MAP: 'gis.hydraulic.map',
  ZONING_LIST: 'gis.hydraulic.zoning.list',
  ZONING_BY_ID: 'gis.hydraulic.zoning.by-id',
  VALVES_LIST: 'gis.hydraulic.valves.list',
  VALVES_REGULATING: 'gis.hydraulic.valves.regulating',
  VALVES_CONTROL: 'gis.hydraulic.valves.control',
  VALVES_BY_CODE: 'gis.hydraulic.valves.by-code',
  VALVES_NEARBY: 'gis.hydraulic.valves.nearby',
  VALVES_AFFECTED_CONNECTIONS: 'gis.hydraulic.valves.affected-connections',
  SECTORS_SUMMARY: 'gis.hydraulic.sectors.summary',
} as const;

export type HydraulicGisPattern =
  (typeof HYDRAULIC_GIS_PATTERNS)[keyof typeof HYDRAULIC_GIS_PATTERNS];

export const HYDRAULIC_MAP_DEFAULT_LAYERS = [
  'zoning',
  'regulating_valves',
  'control_valves',
] as const;

export const NEARBY_VALVES_DEFAULTS = {
  RADIUS_METERS: 500,
  MIN_RADIUS_METERS: 10,
  MAX_RADIUS_METERS: 25000,
  LIMIT: 20,
  MIN_LIMIT: 1,
  MAX_LIMIT: 200,
} as const;
