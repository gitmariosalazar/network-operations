import { GeoJsonGeometry } from './map-geojson';
import { HydraulicMapLayer, ValveCategory } from '../request/hydraulic-gis.query';

export type HydraulicNodeType =
  | 'ZONING_POLYGON'
  | 'ZONING_LINE'
  | 'REGULATING_VALVE'
  | 'CONTROL_VALVE';

export type GeoJsonBbox = readonly [number, number, number, number];

export interface ZoningFeatureProperties {
  readonly nodeType: 'ZONING_POLYGON' | 'ZONING_LINE';
  readonly zoneId: number;
  readonly code: string;
  readonly name: string;
  readonly sector: string;
  readonly entity: string | null;
  readonly isPolygon: boolean;
  readonly originallyClosed: boolean;
  readonly autoClosed: boolean;
  readonly closureGapMeters: number;
  readonly areaSquareMeters: number | null;
  readonly areaHectares: number | null;
  readonly perimeterMeters: number;
  readonly regulatingValvesCount: number;
  readonly controlValvesCount: number;
  readonly totalValvesCount: number;
  readonly colorMarker: string;
  readonly sourceFile: string;
}

export interface ZoningGeoJsonFeature {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: GeoJsonGeometry;
  readonly properties: ZoningFeatureProperties;
}

export interface ZoningGeoJsonResponse {
  readonly type: 'FeatureCollection';
  readonly features: readonly ZoningGeoJsonFeature[];
}

export interface RelatedHydraulicSectorOverlap {
  readonly hydraulicSectorId: number;
  readonly code: string;
  readonly name: string;
  readonly coveredPercentage: number;
}

export interface ZoningZoneDetailResponse extends ZoningFeatureProperties {
  readonly fidOrigin: number | null;
  readonly colorCad: number | null;
  readonly linetype: string | null;
  readonly elevation: number | null;
  readonly centroidLatitude: number | null;
  readonly centroidLongitude: number | null;
  readonly geometry: GeoJsonGeometry;
  readonly relatedHydraulicSectors: readonly RelatedHydraulicSectorOverlap[];
}

export interface ValveFeatureProperties {
  readonly nodeType: 'REGULATING_VALVE' | 'CONTROL_VALVE';
  readonly valveType: ValveCategory;
  readonly valveId: number;
  readonly code: string;
  readonly name: string;
  readonly diameter: string | null;
  readonly diameterMm: number | null;
  readonly sector: string | null;
  readonly zoneId: number | null;
  readonly zoneCode: string | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly onZoneBoundary: boolean;
  readonly distanceToZoneMeters: number;
  readonly colorMarker: string;
  readonly sourceFile: string;
}

export interface ValveGeoJsonFeature {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: GeoJsonGeometry;
  readonly properties: ValveFeatureProperties;
}

export interface ValveGeoJsonResponse {
  readonly type: 'FeatureCollection';
  readonly features: readonly ValveGeoJsonFeature[];
}

export interface ValveDetailResponse extends ValveFeatureProperties {
  readonly fidOrigin: number | null;
  readonly entity: string | null;
  readonly elevation: number | null;
  readonly geometry: GeoJsonGeometry;
}

export interface NearbyValveResponse extends ValveDetailResponse {
  readonly distanceMeters: number;
}

export interface SectorValvesSummaryResponse {
  readonly sector: string;
  readonly totalZones: number;
  readonly polygonZones: number;
  readonly totalRegulatingValves: number;
  readonly regulatingByDiameter: Readonly<Record<string, number>>;
  readonly totalControlValves: number;
  readonly totalValves: number;
  readonly colorMarker: string;
}

export type HydraulicMapFeature = ZoningGeoJsonFeature | ValveGeoJsonFeature;

export interface HydraulicMapLayerCounts {
  readonly zoning: number;
  readonly regulatingValves: number;
  readonly controlValves: number;
}

export interface HydraulicMapMetadata {
  readonly totalFeatures: number;
  readonly activeLayers: readonly HydraulicMapLayer[];
  readonly countsByLayer: HydraulicMapLayerCounts;
  readonly availableSectors: readonly string[];
  readonly availableDiametersMm: readonly number[];
  readonly bbox: GeoJsonBbox | null;
}

export interface HydraulicMapGeoJsonResponse {
  readonly type: 'FeatureCollection';
  readonly metadata: HydraulicMapMetadata;
  readonly features: readonly HydraulicMapFeature[];
}

export interface AffectedConnectionFeatureProperties {
  readonly nodeType: 'AFFECTED_CONNECTION';
  readonly connectionId: string;
  readonly cadastralKey: string;
  readonly meterNumber: string | null;
  readonly address: string | null;
  readonly reference: string | null;
  readonly peopleCount: number | null;
  readonly statusName: string | null;
  readonly isActive: boolean;
  readonly zoneId: number;
  readonly zoneCode: string;
  readonly sector: string;
  readonly suppliedByTank: string | null;
  readonly closedValveCodes: readonly string[];
  readonly latitude: number;
  readonly longitude: number;
  readonly colorMarker: string;
}

export interface AffectedConnectionGeoJsonFeature {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: GeoJsonGeometry;
  readonly properties: AffectedConnectionFeatureProperties;
}

export interface ValveAffectedConnectionsSummary {
  readonly requestedValveCodes: readonly string[];
  readonly matchedValveCodes: readonly string[];
  readonly affectedZoneIds: readonly number[];
  readonly affectedZoneCodes: readonly string[];
  readonly affectedSectors: readonly string[];
  readonly totalAffectedConnections: number;
  readonly estimatedAffectedPeople: number;
}

export interface ValveAffectedConnectionsResponse {
  readonly type: 'FeatureCollection';
  readonly summary: ValveAffectedConnectionsSummary;
  readonly features: readonly AffectedConnectionGeoJsonFeature[];
}
