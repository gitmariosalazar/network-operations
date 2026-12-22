export type ValveCategory = 'regulating' | 'control';

export type HydraulicMapLayer =
  | 'zoning'
  | 'regulating_valves'
  | 'control_valves';

export type ZoningGeometryMode = 'polygon' | 'line';

export type RegulatingValveGeometryMode = 'point' | 'symbol';

export interface ZoningFilterQuery {
  readonly sector?: string;
  readonly onlyPolygons?: boolean;
  readonly includeAutoClosed?: boolean;
  readonly geometryMode?: ZoningGeometryMode;
}

export interface RegulatingValveFilterQuery {
  readonly sector?: string;
  readonly zoneId?: number;
  readonly diameterMm?: number;
  readonly geometryMode?: RegulatingValveGeometryMode;
}

export interface ControlValveFilterQuery {
  readonly sector?: string;
  readonly zoneId?: number;
  readonly onlyOnBoundary?: boolean;
}

export interface UnifiedValveFilterQuery {
  readonly sector?: string;
  readonly zoneId?: number;
  readonly valveType?: ValveCategory;
  readonly diameterMm?: number;
}

export interface HydraulicMapFilterQuery {
  readonly layers?: readonly HydraulicMapLayer[];
  readonly sector?: string;
  readonly diameterMm?: number;
  readonly onlyPolygons?: boolean;
}

export interface NearbyValvesQuery {
  readonly latitude: number;
  readonly longitude: number;
  readonly radiusMeters?: number;
  readonly limit?: number;
  readonly valveType?: ValveCategory;
}

export interface ZoningByIdQuery {
  readonly id: number;
}

export interface ValveByCodeQuery {
  readonly code: string;
}

export interface ValveAffectedConnectionsQuery {
  readonly valveCodes: readonly string[];
  readonly onlyActive?: boolean;
}
