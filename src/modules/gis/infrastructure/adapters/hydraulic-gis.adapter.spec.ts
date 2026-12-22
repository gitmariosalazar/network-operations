import { HydraulicGisAdapter } from './hydraulic-gis.adapter';
import {
  NearbyValveRowSqlResult,
  SectorSummaryRowSqlResult,
  ValveRowSqlResult,
  ZoningDetailRowSqlResult,
  ZoningRowSqlResult,
} from '../interfaces/hydraulic-gis.sql.result';

describe('HydraulicGisAdapter', () => {
  it('maps zoning polygon rows preserving numeric zeros and deterministic colors', () => {
    const row: ZoningRowSqlResult = {
      ogc_fid: 17,
      fid_origen: 16,
      codigo_zona: 'ZON-017',
      name: 'Sector Atuntaqui',
      sector: 'Sector Atuntaqui',
      entity: 'LWPolyline',
      color_cad: 1,
      linetype: 'DASHED2',
      elevation: 0,
      es_poligono: true,
      cerrado_originalmente: true,
      fue_autocerrado: false,
      brecha_cierre_m: '0.00',
      area_m2: '1212225.20',
      perimetro_m: '4512.50',
      fuente_archivo: 'zonificacion.kmz',
      geometry_json: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [-78.22, 0.33],
              [-78.21, 0.33],
              [-78.21, 0.34],
              [-78.22, 0.33],
            ],
          ],
        ],
      },
      geometry_is_polygon: true,
      regulating_valves_count: 0,
      control_valves_count: 3,
    };

    const result = HydraulicGisAdapter.toZoningGeoJsonResponse([row]);
    expect(result.type).toBe('FeatureCollection');
    expect(result.features).toHaveLength(1);
    expect(result.features[0].id).toBe('zoning_17');
    expect(result.features[0].properties).toEqual({
      nodeType: 'ZONING_POLYGON',
      zoneId: 17,
      code: 'ZON-017',
      name: 'Sector Atuntaqui',
      sector: 'Sector Atuntaqui',
      entity: 'LWPolyline',
      isPolygon: true,
      originallyClosed: true,
      autoClosed: false,
      closureGapMeters: 0,
      areaSquareMeters: 1212225.2,
      areaHectares: 121.2225,
      perimeterMeters: 4512.5,
      regulatingValvesCount: 0,
      controlValvesCount: 3,
      totalValvesCount: 3,
      colorMarker: '#0EA5E9',
      sourceFile: 'zonificacion.kmz',
    });
  });

  it('maps zoning detail including related hydraulic sector overlaps', () => {
    const detailRow: ZoningDetailRowSqlResult = {
      ogc_fid: 20,
      fid_origen: 19,
      codigo_zona: 'ZON-020',
      name: 'Sector Atuntaqui',
      sector: 'Sector Atuntaqui',
      entity: 'LWPolyline',
      color_cad: 1,
      linetype: 'DASHED2',
      elevation: 0,
      es_poligono: true,
      cerrado_originalmente: true,
      fue_autocerrado: false,
      brecha_cierre_m: 0,
      area_m2: '1861957.40',
      perimetro_m: '5200.00',
      fuente_archivo: 'zonificacion.kmz',
      geometry_json: {
        type: 'MultiPolygon',
        coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]],
      },
      geometry_is_polygon: true,
      regulating_valves_count: 0,
      control_valves_count: 1,
      centroid_lat: '0.335123',
      centroid_lng: '-78.211234',
      related_hydraulic_sectors: [
        {
          hydraulic_sector_id: 1,
          code: 'COB-RANCHO',
          name: 'Cobertura El Rancho',
          covered_percentage: '100.0',
        },
      ],
    };

    const detail = HydraulicGisAdapter.toZoningDetailResponse(detailRow);
    expect(detail.centroidLatitude).toBe(0.335123);
    expect(detail.centroidLongitude).toBe(-78.211234);
    expect(detail.relatedHydraulicSectors).toEqual([
      {
        hydraulicSectorId: 1,
        code: 'COB-RANCHO',
        name: 'Cobertura El Rancho',
        coveredPercentage: 100,
      },
    ]);
  });

  it('maps regulating and control valves with appropriate colors and coordinates', () => {
    const regRow: ValveRowSqlResult = {
      valve_type: 'regulating',
      ogc_fid: 12,
      fid_origen: 0,
      codigo: 'VREG-40MM-01',
      name: 'Reguladora 40mm',
      diametro: '40mm',
      diametro_mm: 40,
      entity: 'Circle',
      elevation: 0,
      sector: 'Sector San Roque',
      zonificacion_id: 42,
      zone_code: 'ZON-042',
      latitude: '0.29945012',
      longitude: '-78.24179345',
      en_borde_zona: false,
      distancia_zona_m: '0.00',
      fuente_archivo: 'valvula_40mm.kmz',
      geometry_json: {
        type: 'Point',
        coordinates: [-78.24179345, 0.29945012],
      },
    };

    const ctrlRow: NearbyValveRowSqlResult = {
      valve_type: 'control',
      ogc_fid: 20,
      fid_origen: 19,
      codigo: 'VCTRL-020',
      name: 'Válvula Control 20 - Sector Andrade Marin',
      diametro: null,
      diametro_mm: null,
      entity: null,
      elevation: null,
      sector: 'Sector Andrade Marin',
      zonificacion_id: 28,
      zone_code: 'ZON-028',
      latitude: '0.321286',
      longitude: '-78.212055',
      en_borde_zona: true,
      distancia_zona_m: '1.49',
      fuente_archivo: 'valvula_control.kmz',
      geometry_json: {
        type: 'Point',
        coordinates: [-78.212055, 0.321286],
      },
      distance_meters: '124.567',
    };

    const regFeature = HydraulicGisAdapter.toValveGeoJsonFeature(regRow);
    expect(regFeature.id).toBe('valve_reg_12');
    expect(regFeature.properties.nodeType).toBe('REGULATING_VALVE');
    expect(regFeature.properties.colorMarker).toBe('#22C55E');
    expect(regFeature.properties.latitude).toBe(0.29945);

    const nearby = HydraulicGisAdapter.toNearbyValveResponse(ctrlRow);
    expect(nearby.nodeType).toBe('CONTROL_VALVE');
    expect(nearby.colorMarker).toBe('#DC2626');
    expect(nearby.onZoneBoundary).toBe(true);
    expect(nearby.distanceMeters).toBe(124.57);
  });

  it('maps dynamic diameter breakdowns in sector summaries', () => {
    const summaryRow: SectorSummaryRowSqlResult = {
      sector: 'Sector San Roque',
      total_zones: '14',
      polygon_zones: '13',
      total_regulating_valves: '35',
      regulating_by_diameter: {
        '32mm': 11,
        '40mm': 10,
        '50mm': 11,
        '90mm': 3,
      },
      total_control_valves: '19',
      total_valves: '54',
    };

    const [summary] = HydraulicGisAdapter.toSectorSummaryResponse([summaryRow]);
    expect(summary.totalValves).toBe(54);
    expect(summary.regulatingByDiameter['40mm']).toBe(10);
    expect(summary.colorMarker).toBe('#10B981');
  });
});
