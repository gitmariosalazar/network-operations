import { Injectable } from '@nestjs/common';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { RegulatingValveFilterQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { ValveGeoJsonResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetRegulatingValvesGeoJsonUseCase {
  constructor(
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(
    filter: RegulatingValveFilterQuery = {},
  ): Promise<ValveGeoJsonResponse> {
    const normalizedFilter: RegulatingValveFilterQuery = {
      sector: filter.sector?.trim() || undefined,
      zoneId:
        typeof filter.zoneId === 'number' && Number.isInteger(filter.zoneId)
          ? filter.zoneId
          : undefined,
      diameterMm:
        typeof filter.diameterMm === 'number' &&
        Number.isInteger(filter.diameterMm) &&
        filter.diameterMm > 0
          ? filter.diameterMm
          : undefined,
      geometryMode: filter.geometryMode ?? 'point',
    };

    return this.valveRepository.findRegulatingValvesGeoJson(normalizedFilter);
  }
}
