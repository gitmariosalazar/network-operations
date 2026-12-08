import { GisAdapter } from './gis.adapter';
import { MapGeojsonSqlResult } from '../interfaces/map-geojson.sql.result';

describe('GisAdapter.toResponse', () => {
  it('maps HYDRAULIC_SECTOR MultiPolygon features preserving all sector metadata and numeric fields', () => {
    const sqlResult: MapGeojsonSqlResult = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'sector_1',
          geometry: {
            type: 'MultiPolygon',
            coordinates: [
              [
                [
                  [-78.21, 0.35],
                  [-78.2, 0.35],
                  [-78.2, 0.36],
                  [-78.21, 0.35],
                ],
              ],
            ],
          },
          properties: {
            node_type: 'HYDRAULIC_SECTOR',
            sector_id: 1,
            code: 'COB-RANCHO',
            name: 'Cobertura El Rancho',
            facility_type: 'Sector Hidráulico (DMA)',
            supplied_by_tank: 'Planta de Tratamiento El Rancho - Chaltura',
            supplier_type: 'PLANTA',
            source: 'Planta de Tratamiento El Rancho - Chaltura',
            source_code: 'PTAP-RAN-01',
            description: 'Polígono oficial de cobertura El Rancho',
            estimated_population: 4200,
            endowment_l_hab_day: '150.00',
            area_hectares: '84.35',
            active_connections_count: 681,
            color_marker: '#06B6D4',
          },
        },
        {
          type: 'Feature',
          id: 'tank_6',
          geometry: {
            type: 'Point',
            coordinates: [-78.213795, 0.35875],
          },
          properties: {
            node_type: 'PLANTA',
            name: 'Planta de Tratamiento El Rancho - Chaltura',
            code: 'PTAP-RAN-01',
            facility_type: 'Planta de Tratamiento',
            color_marker: '#10B981',
          },
        },
      ],
    };

    const response = GisAdapter.toResponse(sqlResult);

    expect(response.type).toBe('FeatureCollection');
    expect(response.features).toHaveLength(2);

    const sectorFeature = response.features[0];
    expect(sectorFeature.id).toBe('sector_1');
    expect(sectorFeature.geometry.type).toBe('MultiPolygon');
    expect(sectorFeature.properties).toEqual(
      expect.objectContaining({
        nodeType: 'HYDRAULIC_SECTOR',
        sectorId: 1,
        code: 'COB-RANCHO',
        name: 'Cobertura El Rancho',
        facilityType: 'Sector Hidráulico (DMA)',
        suppliedByTank: 'Planta de Tratamiento El Rancho - Chaltura',
        supplierType: 'PLANTA',
        description: 'Polígono oficial de cobertura El Rancho',
        estimatedPopulation: 4200,
        endowmentLHabDay: 150,
        areaHectares: 84.35,
        activeConnectionsCount: 681,
        colorMarker: '#06B6D4',
      }),
    );

    const plantFeature = response.features[1];
    expect(plantFeature.properties.nodeType).toBe('PLANTA');
    expect(plantFeature.properties.sectorId).toBeUndefined();
    expect(plantFeature.properties.areaHectares).toBeUndefined();
  });

  it('preserves zero values for activeConnectionsCount instead of dropping them as falsy', () => {
    const sqlResult: MapGeojsonSqlResult = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'sector_2',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-78.21, 0.31],
                [-78.2, 0.31],
                [-78.2, 0.32],
                [-78.21, 0.31],
              ],
            ],
          },
          properties: {
            node_type: 'HYDRAULIC_SECTOR',
            sector_id: 2,
            code: 'COB-GRAL-ENRIQUEZ',
            name: 'Cobertura General Enríquez',
            active_connections_count: 0,
            area_hectares: '0',
            description: null,
          },
        },
      ],
    };

    const response = GisAdapter.toResponse(sqlResult);

    expect(response.features[0].properties.activeConnectionsCount).toBe(0);
    expect(response.features[0].properties.areaHectares).toBe(0);
    expect(response.features[0].properties.description).toBeUndefined();
  });
});
