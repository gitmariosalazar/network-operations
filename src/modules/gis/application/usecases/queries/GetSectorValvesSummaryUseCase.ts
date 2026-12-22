import { Injectable } from '@nestjs/common';
import { HydraulicZoningRepositoryContract } from '../../../domain/contracts/hydraulic-zoning.repository.contract';
import { SectorValvesSummaryResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetSectorValvesSummaryUseCase {
  constructor(
    private readonly zoningRepository: HydraulicZoningRepositoryContract,
  ) {}

  async execute(): Promise<readonly SectorValvesSummaryResponse[]> {
    return this.zoningRepository.findSectorSummaries();
  }
}
