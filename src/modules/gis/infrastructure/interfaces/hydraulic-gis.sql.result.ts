import { GeoJsonGeometry } from '../../domain/schemas/response/map-geojson';
import { ValveCategory } from '../../domain/schemas/request/hydraulic-gis.query';

export interface ZoningRowSqlResult {
  readonly ogc_fid: number;
  readonly fid_origen: number | null;
  readonly codigo_zona: string;
  readonly name: string;
  readonly sector: string;
  readonly entity: string | null;
  readonly color_cad: number | null;
  readonly linetype: string | null;
  readonly elevation: number | string | null;
  readonly es_poligono: boolean;
  readonly cerrado_originalmente: boolean;
  readonly fue_autocerrado: boolean;
  readonly brecha_cierre_m: number | string;
  readonly area_m2: number | string | null;
  readonly perimetro_m: number | string;
  readonly fuente_archivo: string;
  readonly geometry_json: GeoJsonGeometry;
  readonly geometry_is_polygon: boolean;
  readonly regulating_valves_count: number | string;
  readonly control_valves_count: number | string;
}

export interface RelatedHydraulicSectorSqlResult {
  readonly hydraulic_sector_id: number;
  readonly code: string;
  readonly name: string;
  readonly covered_percentage: number | string;
}

export interface ZoningDetailRowSqlResult extends ZoningRowSqlResult {
  readonly centroid_lat: number | string | null;
  readonly centroid_lng: number | string | null;
  readonly related_hydraulic_sectors: readonly RelatedHydraulicSectorSqlResult[] | null;
}

export interface ValveRowSqlResult {
  readonly valve_type: ValveCategory;
  readonly ogc_fid: number;
  readonly fid_origen: number | null;
  readonly codigo: string;
  readonly name: string;
  readonly diametro: string | null;
  readonly diametro_mm: number | null;
  readonly entity: string | null;
  readonly elevation: number | string | null;
  readonly sector: string | null;
  readonly zonificacion_id: number | null;
  readonly zone_code: string | null;
  readonly latitude: number | string;
  readonly longitude: number | string;
  readonly en_borde_zona: boolean;
  readonly distancia_zona_m: number | string;
  readonly fuente_archivo: string;
  readonly geometry_json: GeoJsonGeometry;
}

export interface NearbyValveRowSqlResult extends ValveRowSqlResult {
  readonly distance_meters: number | string;
}

export interface SectorSummaryRowSqlResult {
  readonly sector: string;
  readonly total_zones: number | string;
  readonly polygon_zones: number | string;
  readonly total_regulating_valves: number | string;
  readonly regulating_by_diameter: Readonly<Record<string, number>> | null;
  readonly total_control_valves: number | string;
  readonly total_valves: number | string;
}

export interface MatchedValveZoneSqlResult {
  readonly valve_code: string;
  readonly zonificacion_id: number;
  readonly codigo_zona: string;
  readonly sector: string;
}

export interface AffectedConnectionRowSqlResult {
  readonly acometida_id: string;
  readonly clave_catastral: string;
  readonly numero_medidor: string | null;
  readonly direccion: string | null;
  readonly referencia: string | null;
  readonly numero_personas: number | string | null;
  readonly estado_nombre: string | null;
  readonly is_active: boolean;
  readonly zone_id: number;
  readonly zone_code: string;
  readonly sector: string;
  readonly supplied_by_tank: string | null;
  readonly closed_valve_codes: readonly string[];
  readonly latitude: number | string;
  readonly longitude: number | string;
  readonly geometry_json: GeoJsonGeometry;
}
