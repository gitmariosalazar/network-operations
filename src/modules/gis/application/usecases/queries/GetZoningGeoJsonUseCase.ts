import { Injectable } from '@nestjs/common';
import { HydraulicZoningRepositoryContract } from '../../../domain/contracts/hydraulic-zoning.repository.contract';
import { ZoningFilterQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { ZoningGeoJsonResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetZoningGeoJsonUseCase {
  constructor(
    private readonly zoningRepository: HydraulicZoningRepositoryContract,
  ) {}

  async execute(filter: ZoningFilterQuery = {}): Promise<ZoningGeoJsonResponse> {
    const normalizedFilter: ZoningFilterQuery = {
      sector: filter.sector?.trim() || undefined,
      onlyPolygons: filter.onlyPolygons ?? true,
      includeAutoClosed: filter.includeAutoClosed ?? true,
      geometryMode: filter.geometryMode ?? 'polygon',
    };

    return this.zoningRepository.findZoningGeoJson(normalizedFilter);
  }
}
