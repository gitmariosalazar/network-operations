import {
  AffectedConnectionGeoJsonFeature,
  NearbyValveResponse,
  RelatedHydraulicSectorOverlap,
  SectorValvesSummaryResponse,
  ValveAffectedConnectionsResponse,
  ValveDetailResponse,
  ValveFeatureProperties,
  ValveGeoJsonFeature,
  ValveGeoJsonResponse,
  ZoningFeatureProperties,
  ZoningGeoJsonFeature,
  ZoningGeoJsonResponse,
  ZoningZoneDetailResponse,
} from '../../domain/schemas/response/hydraulic-gis.response';
import {
  AffectedConnectionRowSqlResult,
  MatchedValveZoneSqlResult,
  NearbyValveRowSqlResult,
  RelatedHydraulicSectorSqlResult,
  SectorSummaryRowSqlResult,
  ValveRowSqlResult,
  ZoningDetailRowSqlResult,
  ZoningRowSqlResult,
} from '../interfaces/hydraulic-gis.sql.result';

const SECTOR_COLOR_PALETTE: Readonly<Record<string, string>> = {
  'Sector Atuntaqui': '#0EA5E9',
  'Sector San Roque': '#10B981',
  'Sector Andrade Marin': '#6366F1',
  'Sector Natabuela': '#F59E0B',
  'Sectores Chaltura': '#EC4899',
  'Sectores Imbaya': '#14B8A6',
};

const REGULATING_DIAMETER_COLOR_PALETTE: Readonly<Record<number, string>> = {
  32: '#F59E0B',
  40: '#22C55E',
  50: '#06B6D4',
  90: '#8B5CF6',
};

const FALLBACK_COLORS: readonly string[] = [
  '#0284C7',
  '#059669',
  '#7C3AED',
  '#D97706',
  '#DB2777',
  '#0D9488',
  '#4F46E5',
];

const CONTROL_VALVE_COLOR = '#2563EB';
const CONTROL_VALVE_BOUNDARY_COLOR = '#DC2626';
const AFFECTED_CONNECTION_COLOR = '#F97316';

export class HydraulicGisAdapter {
  private static toNumber(value: number | string | null | undefined): number {
    if (value === null || value === undefined || value === '') {
      return 0;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private static toNullableNumber(
    value: number | string | null | undefined,
  ): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private static resolveDeterministicFallbackColor(seed: string): string {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
  }

  static resolveSectorColor(sector: string): string {
    return (
      SECTOR_COLOR_PALETTE[sector] ??
      this.resolveDeterministicFallbackColor(sector)
    );
  }

  static resolveValveColor(
    valveType: 'regulating' | 'control',
    diameterMm: number | null,
    onZoneBoundary: boolean,
  ): string {
    if (valveType === 'control') {
      return onZoneBoundary
        ? CONTROL_VALVE_BOUNDARY_COLOR
        : CONTROL_VALVE_COLOR;
    }
    if (diameterMm !== null && REGULATING_DIAMETER_COLOR_PALETTE[diameterMm]) {
      return REGULATING_DIAMETER_COLOR_PALETTE[diameterMm];
    }
    return this.resolveDeterministicFallbackColor(
      `reg-${diameterMm ?? 'unknown'}`,
    );
  }

  private static toZoningProperties(
    row: ZoningRowSqlResult,
  ): ZoningFeatureProperties {
    const areaSquareMeters = this.toNullableNumber(row.area_m2);
    const areaHectares =
      areaSquareMeters !== null
        ? Number((areaSquareMeters / 10000).toFixed(4))
        : null;
    const regulatingValvesCount = this.toNumber(row.regulating_valves_count);
    const controlValvesCount = this.toNumber(row.control_valves_count);

    return {
      nodeType: row.geometry_is_polygon ? 'ZONING_POLYGON' : 'ZONING_LINE',
      zoneId: row.ogc_fid,
      code: row.codigo_zona,
      name: row.name,
      sector: row.sector,
      entity: row.entity,
      isPolygon: row.es_poligono,
      originallyClosed: row.cerrado_originalmente,
      autoClosed: row.fue_autocerrado,
      closureGapMeters: this.toNumber(row.brecha_cierre_m),
      areaSquareMeters,
      areaHectares,
      perimeterMeters: this.toNumber(row.perimetro_m),
      regulatingValvesCount,
      controlValvesCount,
      totalValvesCount: regulatingValvesCount + controlValvesCount,
      colorMarker: this.resolveSectorColor(row.sector),
      sourceFile: row.fuente_archivo,
    };
  }

  static toZoningGeoJsonFeature(row: ZoningRowSqlResult): ZoningGeoJsonFeature {
    return {
      type: 'Feature',
      id: `zoning_${row.ogc_fid}`,
      geometry: row.geometry_json,
      properties: this.toZoningProperties(row),
    };
  }

  static toZoningGeoJsonResponse(
    rows: readonly ZoningRowSqlResult[],
  ): ZoningGeoJsonResponse {
    return {
      type: 'FeatureCollection',
      features: rows.map((row) => this.toZoningGeoJsonFeature(row)),
    };
  }

  static toZoningDetailResponse(
    row: ZoningDetailRowSqlResult,
  ): ZoningZoneDetailResponse {
    const base = this.toZoningProperties(row);
    const relatedHydraulicSectors: readonly RelatedHydraulicSectorOverlap[] = (
      row.related_hydraulic_sectors ?? []
    ).map((rel: RelatedHydraulicSectorSqlResult) => ({
      hydraulicSectorId: rel.hydraulic_sector_id,
      code: rel.code,
      name: rel.name,
      coveredPercentage: this.toNumber(rel.covered_percentage),
    }));

    return {
      ...base,
      fidOrigin: row.fid_origen,
      colorCad: row.color_cad,
      linetype: row.linetype,
      elevation: this.toNullableNumber(row.elevation),
      centroidLatitude: this.toNullableNumber(row.centroid_lat),
      centroidLongitude: this.toNullableNumber(row.centroid_lng),
      geometry: row.geometry_json,
      relatedHydraulicSectors,
    };
  }

  private static toValveProperties(
    row: ValveRowSqlResult,
  ): ValveFeatureProperties {
    const isRegulating = row.valve_type === 'regulating';
    const diameterMm = this.toNullableNumber(row.diametro_mm);

    return {
      nodeType: isRegulating ? 'REGULATING_VALVE' : 'CONTROL_VALVE',
      valveType: row.valve_type,
      valveId: row.ogc_fid,
      code: row.codigo,
      name: row.name,
      diameter: row.diametro,
      diameterMm,
      sector: row.sector,
      zoneId: row.zonificacion_id,
      zoneCode: row.zone_code,
      latitude: Number(this.toNumber(row.latitude).toFixed(6)),
      longitude: Number(this.toNumber(row.longitude).toFixed(6)),
      onZoneBoundary: row.en_borde_zona,
      distanceToZoneMeters: this.toNumber(row.distancia_zona_m),
      colorMarker: this.resolveValveColor(
        row.valve_type,
        diameterMm,
        row.en_borde_zona,
      ),
      sourceFile: row.fuente_archivo,
    };
  }

  static toValveGeoJsonFeature(row: ValveRowSqlResult): ValveGeoJsonFeature {
    const prefix =
      row.valve_type === 'regulating' ? 'valve_reg' : 'valve_ctrl';
    return {
      type: 'Feature',
      id: `${prefix}_${row.ogc_fid}`,
      geometry: row.geometry_json,
      properties: this.toValveProperties(row),
    };
  }

  static toValveGeoJsonResponse(
    rows: readonly ValveRowSqlResult[],
  ): ValveGeoJsonResponse {
    return {
      type: 'FeatureCollection',
      features: rows.map((row) => this.toValveGeoJsonFeature(row)),
    };
  }

  static toValveDetailResponse(row: ValveRowSqlResult): ValveDetailResponse {
    return {
      ...this.toValveProperties(row),
      fidOrigin: row.fid_origen,
      entity: row.entity,
      elevation: this.toNullableNumber(row.elevation),
      geometry: row.geometry_json,
    };
  }

  static toNearbyValveResponse(
    row: NearbyValveRowSqlResult,
  ): NearbyValveResponse {
    return {
      ...this.toValveDetailResponse(row),
      distanceMeters: Number(this.toNumber(row.distance_meters).toFixed(2)),
    };
  }

  static toSectorSummaryResponse(
    rows: readonly SectorSummaryRowSqlResult[],
  ): readonly SectorValvesSummaryResponse[] {
    return rows.map((row) => ({
      sector: row.sector,
      totalZones: this.toNumber(row.total_zones),
      polygonZones: this.toNumber(row.polygon_zones),
      totalRegulatingValves: this.toNumber(row.total_regulating_valves),
      regulatingByDiameter: row.regulating_by_diameter ?? {},
      totalControlValves: this.toNumber(row.total_control_valves),
      totalValves: this.toNumber(row.total_valves),
      colorMarker: this.resolveSectorColor(row.sector),
    }));
  }

  static toAffectedConnectionsResponse(
    requestedValveCodes: readonly string[],
    matchedValves: readonly MatchedValveZoneSqlResult[],
    rows: readonly AffectedConnectionRowSqlResult[],
  ): ValveAffectedConnectionsResponse {
    const matchedValveCodes = Array.from(
      new Set(matchedValves.map((m) => m.valve_code)),
    ).sort((a, b) => a.localeCompare(b));

    const affectedZoneIds = Array.from(
      new Set(matchedValves.map((m) => m.zonificacion_id)),
    ).sort((a, b) => a - b);

    const affectedZoneCodes = Array.from(
      new Set(matchedValves.map((m) => m.codigo_zona)),
    ).sort((a, b) => a.localeCompare(b));

    const affectedSectors = Array.from(
      new Set(matchedValves.map((m) => m.sector)),
    ).sort((a, b) => a.localeCompare(b));

    let estimatedAffectedPeople = 0;

    const features: readonly AffectedConnectionGeoJsonFeature[] = rows.map(
      (row) => {
        const peopleCount = this.toNullableNumber(row.numero_personas);
        if (peopleCount !== null && peopleCount > 0) {
          estimatedAffectedPeople += peopleCount;
        }

        return {
          type: 'Feature',
          id: `affected_conn_${row.acometida_id}`,
          geometry: row.geometry_json,
          properties: {
            nodeType: 'AFFECTED_CONNECTION',
            connectionId: row.acometida_id,
            cadastralKey: row.clave_catastral,
            meterNumber: row.numero_medidor,
            address: row.direccion,
            reference: row.referencia,
            peopleCount,
            statusName: row.estado_nombre,
            isActive: row.is_active,
            zoneId: row.zone_id,
            zoneCode: row.zone_code,
            sector: row.sector,
            suppliedByTank: row.supplied_by_tank,
            closedValveCodes: row.closed_valve_codes ?? [],
            latitude: Number(this.toNumber(row.latitude).toFixed(6)),
            longitude: Number(this.toNumber(row.longitude).toFixed(6)),
            colorMarker: AFFECTED_CONNECTION_COLOR,
          },
        };
      },
    );

    return {
      type: 'FeatureCollection',
      summary: {
        requestedValveCodes,
        matchedValveCodes,
        affectedZoneIds,
        affectedZoneCodes,
        affectedSectors,
        totalAffectedConnections: features.length,
        estimatedAffectedPeople,
      },
      features,
    };
  }
}
