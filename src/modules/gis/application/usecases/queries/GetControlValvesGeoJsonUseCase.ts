import { Injectable } from '@nestjs/common';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { ControlValveFilterQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { ValveGeoJsonResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetControlValvesGeoJsonUseCase {
  constructor(
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(
    filter: ControlValveFilterQuery = {},
  ): Promise<ValveGeoJsonResponse> {
    const normalizedFilter: ControlValveFilterQuery = {
      sector: filter.sector?.trim() || undefined,
      zoneId:
        typeof filter.zoneId === 'number' && Number.isInteger(filter.zoneId)
          ? filter.zoneId
          : undefined,
      onlyOnBoundary: filter.onlyOnBoundary ?? false,
    };

    return this.valveRepository.findControlValvesGeoJson(normalizedFilter);
  }
}
