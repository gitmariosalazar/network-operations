import { Injectable } from '@nestjs/common';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { UnifiedValveFilterQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { ValveGeoJsonResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetAllValvesGeoJsonUseCase {
  constructor(
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(
    filter: UnifiedValveFilterQuery = {},
  ): Promise<ValveGeoJsonResponse> {
    const normalizedFilter: UnifiedValveFilterQuery = {
      sector: filter.sector?.trim() || undefined,
      zoneId:
        typeof filter.zoneId === 'number' && Number.isInteger(filter.zoneId)
          ? filter.zoneId
          : undefined,
      valveType: filter.valveType,
      diameterMm:
        typeof filter.diameterMm === 'number' &&
        Number.isInteger(filter.diameterMm) &&
        filter.diameterMm > 0
          ? filter.diameterMm
          : undefined,
    };

    return this.valveRepository.findAllValvesGeoJson(normalizedFilter);
  }
}
