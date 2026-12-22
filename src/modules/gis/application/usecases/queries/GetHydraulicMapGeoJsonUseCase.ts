import { Injectable } from '@nestjs/common';
import { HYDRAULIC_MAP_DEFAULT_LAYERS } from '../../../domain/constants/gis-patterns.constant';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { HydraulicZoningRepositoryContract } from '../../../domain/contracts/hydraulic-zoning.repository.contract';
import {
  HydraulicMapFilterQuery,
  HydraulicMapLayer,
} from '../../../domain/schemas/request/hydraulic-gis.query';
import {
  GeoJsonBbox,
  HydraulicMapFeature,
  HydraulicMapGeoJsonResponse,
  ValveGeoJsonFeature,
  ZoningGeoJsonFeature,
} from '../../../domain/schemas/response/hydraulic-gis.response';
import { GeoJsonCoordinates } from '../../../domain/schemas/response/map-geojson';

@Injectable()
export class GetHydraulicMapGeoJsonUseCase {
  constructor(
    private readonly zoningRepository: HydraulicZoningRepositoryContract,
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(
    filter: HydraulicMapFilterQuery = {},
  ): Promise<HydraulicMapGeoJsonResponse> {
    const activeLayers = this.resolveActiveLayers(filter.layers);
    const sector = filter.sector?.trim() || undefined;
    const diameterMm =
      typeof filter.diameterMm === 'number' &&
      Number.isInteger(filter.diameterMm) &&
      filter.diameterMm > 0
        ? filter.diameterMm
        : undefined;

    const includeZoning = activeLayers.includes('zoning');
    const includeRegulating = activeLayers.includes('regulating_valves');
    const includeControl = activeLayers.includes('control_valves');

    const [zoningResult, regulatingResult, controlResult] = await Promise.all([
      includeZoning
        ? this.zoningRepository.findZoningGeoJson({
            sector,
            onlyPolygons: filter.onlyPolygons ?? true,
            includeAutoClosed: true,
            geometryMode: 'polygon',
          })
        : Promise.resolve({
            type: 'FeatureCollection' as const,
            features: [] as readonly ZoningGeoJsonFeature[],
          }),
      includeRegulating
        ? this.valveRepository.findRegulatingValvesGeoJson({
            sector,
            diameterMm,
            geometryMode: 'point',
          })
        : Promise.resolve({
            type: 'FeatureCollection' as const,
            features: [] as readonly ValveGeoJsonFeature[],
          }),
      includeControl
        ? this.valveRepository.findControlValvesGeoJson({
            sector,
          })
        : Promise.resolve({
            type: 'FeatureCollection' as const,
            features: [] as readonly ValveGeoJsonFeature[],
          }),
    ]);

    const features: readonly HydraulicMapFeature[] = [
      ...zoningResult.features,
      ...regulatingResult.features,
      ...controlResult.features,
    ];

    const availableSectors = this.extractUniqueSectors(
      zoningResult.features,
      regulatingResult.features,
      controlResult.features,
    );

    const availableDiametersMm = this.extractUniqueDiameters(
      regulatingResult.features,
    );

    return {
      type: 'FeatureCollection',
      metadata: {
        totalFeatures: features.length,
        activeLayers,
        countsByLayer: {
          zoning: zoningResult.features.length,
          regulatingValves: regulatingResult.features.length,
          controlValves: controlResult.features.length,
        },
        availableSectors,
        availableDiametersMm,
        bbox: this.computeBbox(features),
      },
      features,
    };
  }

  private resolveActiveLayers(
    requested?: readonly HydraulicMapLayer[],
  ): readonly HydraulicMapLayer[] {
    if (!requested || requested.length === 0) {
      return [...HYDRAULIC_MAP_DEFAULT_LAYERS];
    }

    const allowed = new Set<HydraulicMapLayer>(HYDRAULIC_MAP_DEFAULT_LAYERS);
    const filtered = Array.from(
      new Set(requested.filter((layer) => allowed.has(layer))),
    );
    return filtered.length > 0 ? filtered : [...HYDRAULIC_MAP_DEFAULT_LAYERS];
  }

  private extractUniqueSectors(
    zoningFeatures: readonly ZoningGeoJsonFeature[],
    regulatingFeatures: readonly ValveGeoJsonFeature[],
    controlFeatures: readonly ValveGeoJsonFeature[],
  ): readonly string[] {
    const sectors = new Set<string>();
    for (const f of zoningFeatures) {
      if (f.properties.sector) sectors.add(f.properties.sector);
    }
    for (const f of regulatingFeatures) {
      if (f.properties.sector) sectors.add(f.properties.sector);
    }
    for (const f of controlFeatures) {
      if (f.properties.sector) sectors.add(f.properties.sector);
    }
    return Array.from(sectors).sort((a, b) => a.localeCompare(b));
  }

  private extractUniqueDiameters(
    regulatingFeatures: readonly ValveGeoJsonFeature[],
  ): readonly number[] {
    const diameters = new Set<number>();
    for (const f of regulatingFeatures) {
      if (f.properties.diameterMm !== null) {
        diameters.add(f.properties.diameterMm);
      }
    }
    return Array.from(diameters).sort((a, b) => a - b);
  }

  private computeBbox(
    features: readonly HydraulicMapFeature[],
  ): GeoJsonBbox | null {
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;

    const visitPosition = (lng: number, lat: number): void => {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      if (lng < minLng) minLng = lng;
      if (lat < minLat) minLat = lat;
      if (lng > maxLng) maxLng = lng;
      if (lat > maxLat) maxLat = lat;
    };

    const traverse = (coords: GeoJsonCoordinates): void => {
      if (coords.length === 0) return;
      if (typeof coords[0] === 'number') {
        const position = coords as number[];
        if (position.length >= 2) {
          visitPosition(position[0], position[1]);
        }
        return;
      }
      for (const nested of coords as GeoJsonCoordinates[]) {
        traverse(nested);
      }
    };

    for (const feature of features) {
      traverse(feature.geometry.coordinates);
    }

    if (!Number.isFinite(minLng)) {
      return null;
    }

    return [
      Number(minLng.toFixed(6)),
      Number(minLat.toFixed(6)),
      Number(maxLng.toFixed(6)),
      Number(maxLat.toFixed(6)),
    ];
  }
}
