import { GetHydraulicMapGeoJsonUseCase } from './GetHydraulicMapGeoJsonUseCase';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { HydraulicZoningRepositoryContract } from '../../../domain/contracts/hydraulic-zoning.repository.contract';
import {
  ValveGeoJsonResponse,
  ZoningGeoJsonResponse,
} from '../../../domain/schemas/response/hydraulic-gis.response';

describe('GetHydraulicMapGeoJsonUseCase', () => {
  const zoningFixture: ZoningGeoJsonResponse = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'zoning_42',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [
              [
                [-78.25, 0.28],
                [-78.21, 0.28],
                [-78.21, 0.31],
                [-78.25, 0.28],
              ],
            ],
          ],
        },
        properties: {
          nodeType: 'ZONING_POLYGON',
          zoneId: 42,
          code: 'ZON-042',
          name: 'Sector San Roque',
          sector: 'Sector San Roque',
          entity: 'LWPolyline',
          isPolygon: true,
          originallyClosed: true,
          autoClosed: false,
          closureGapMeters: 0,
          areaSquareMeters: 500000,
          areaHectares: 50,
          perimeterMeters: 3000,
          regulatingValvesCount: 1,
          controlValvesCount: 1,
          totalValvesCount: 2,
          colorMarker: '#10B981',
          sourceFile: 'zonificacion.kmz',
        },
      },
    ],
  };

  const regulatingFixture: ValveGeoJsonResponse = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'valve_reg_1',
        geometry: { type: 'Point', coordinates: [-78.24, 0.29] },
        properties: {
          nodeType: 'REGULATING_VALVE',
          valveType: 'regulating',
          valveId: 1,
          code: 'VREG-40MM-01',
          name: 'Reguladora 40mm',
          diameter: '40mm',
          diameterMm: 40,
          sector: 'Sector San Roque',
          zoneId: 42,
          zoneCode: 'ZON-042',
          latitude: 0.29,
          longitude: -78.24,
          onZoneBoundary: false,
          distanceToZoneMeters: 0,
          colorMarker: '#22C55E',
          sourceFile: 'valvula_40mm.kmz',
        },
      },
    ],
  };

  const controlFixture: ValveGeoJsonResponse = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'valve_ctrl_1',
        geometry: { type: 'Point', coordinates: [-78.2, 0.35] },
        properties: {
          nodeType: 'CONTROL_VALVE',
          valveType: 'control',
          valveId: 1,
          code: 'VCTRL-001',
          name: 'Válvula Control 01 - Sector Atuntaqui',
          diameter: null,
          diameterMm: null,
          sector: 'Sector Atuntaqui',
          zoneId: 15,
          zoneCode: 'ZON-015',
          latitude: 0.35,
          longitude: -78.2,
          onZoneBoundary: false,
          distanceToZoneMeters: 0,
          colorMarker: '#2563EB',
          sourceFile: 'valvula_control.kmz',
        },
      },
    ],
  };

  const createMocks = () => {
    const zoningRepo: jest.Mocked<HydraulicZoningRepositoryContract> = {
      findZoningGeoJson: jest.fn().mockResolvedValue(zoningFixture),
      findZoningById: jest.fn(),
      findSectorSummaries: jest.fn(),
    };
    const valveRepo: jest.Mocked<HydraulicValveRepositoryContract> = {
      findRegulatingValvesGeoJson: jest
        .fn()
        .mockResolvedValue(regulatingFixture),
      findControlValvesGeoJson: jest.fn().mockResolvedValue(controlFixture),
      findAllValvesGeoJson: jest.fn(),
      findValveByCode: jest.fn(),
      findNearbyValves: jest.fn(),
    };
    return { zoningRepo, valveRepo };
  };

  it('aggregates all three layers and computes metadata and bounding box', async () => {
    const { zoningRepo, valveRepo } = createMocks();
    const useCase = new GetHydraulicMapGeoJsonUseCase(zoningRepo, valveRepo);

    const result = await useCase.execute();

    expect(result.type).toBe('FeatureCollection');
    expect(result.features).toHaveLength(3);
    expect(result.metadata.countsByLayer).toEqual({
      zoning: 1,
      regulatingValves: 1,
      controlValves: 1,
    });
    expect(result.metadata.availableSectors).toEqual([
      'Sector Atuntaqui',
      'Sector San Roque',
    ]);
    expect(result.metadata.availableDiametersMm).toEqual([40]);
    expect(result.metadata.bbox).toEqual([-78.25, 0.28, -78.2, 0.35]);
  });

  it('queries only requested layers when layers filter is provided', async () => {
    const { zoningRepo, valveRepo } = createMocks();
    const useCase = new GetHydraulicMapGeoJsonUseCase(zoningRepo, valveRepo);

    const result = await useCase.execute({
      layers: ['regulating_valves'],
      diameterMm: 40,
    });

    expect(zoningRepo.findZoningGeoJson).not.toHaveBeenCalled();
    expect(valveRepo.findControlValvesGeoJson).not.toHaveBeenCalled();
    expect(valveRepo.findRegulatingValvesGeoJson).toHaveBeenCalledWith({
      sector: undefined,
      diameterMm: 40,
      geometryMode: 'point',
    });
    expect(result.metadata.totalFeatures).toBe(1);
    expect(result.metadata.activeLayers).toEqual(['regulating_valves']);
  });
});
