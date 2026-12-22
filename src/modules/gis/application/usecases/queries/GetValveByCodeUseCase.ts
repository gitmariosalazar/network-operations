import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../settings/environments/status-code';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { ValveDetailResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetValveByCodeUseCase {
  constructor(
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(code: string): Promise<ValveDetailResponse> {
    const normalizedCode = code?.trim().toUpperCase();
    if (!normalizedCode) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'Valve code is required',
      });
    }

    const valve = await this.valveRepository.findValveByCode(normalizedCode);
    if (!valve) {
      throw new RpcException({
        statusCode: statusCode.NOT_FOUND,
        message: `Valve with code "${normalizedCode}" was not found`,
      });
    }

    return valve;
  }
}
