import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../settings/environments/status-code';
import { HydraulicImpactRepositoryContract } from '../../../domain/contracts/hydraulic-impact.repository.contract';
import { ValveAffectedConnectionsQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { ValveAffectedConnectionsResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetValveAffectedConnectionsUseCase {
  constructor(
    private readonly impactRepository: HydraulicImpactRepositoryContract,
  ) {}

  async execute(
    query: ValveAffectedConnectionsQuery,
  ): Promise<ValveAffectedConnectionsResponse> {
    const rawCodes = Array.isArray(query?.valveCodes) ? query.valveCodes : [];
    const normalizedCodes = Array.from(
      new Set(
        rawCodes
          .filter((item): item is string => typeof item === 'string')
          .map((code) => code.trim().toUpperCase())
          .filter(Boolean),
      ),
    );

    if (normalizedCodes.length === 0) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'At least one valve code is required to compute affected connections',
      });
    }

    return this.impactRepository.findAffectedConnectionsByValves({
      valveCodes: normalizedCodes,
      onlyActive: query.onlyActive ?? true,
    });
  }
}
