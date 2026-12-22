import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../settings/environments/status-code';
import { HydraulicZoningRepositoryContract } from '../../../domain/contracts/hydraulic-zoning.repository.contract';
import { ZoningZoneDetailResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetZoningByIdUseCase {
  constructor(
    private readonly zoningRepository: HydraulicZoningRepositoryContract,
  ) {}

  async execute(id: number): Promise<ZoningZoneDetailResponse> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'Zone id must be a positive integer',
      });
    }

    const zone = await this.zoningRepository.findZoningById(id);
    if (!zone) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Zoning record with id ${id} was not found`,
      });
    }

    return zone;
  }
}
