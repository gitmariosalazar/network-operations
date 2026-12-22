import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { statusCode } from '../../../../../settings/environments/status-code';
import { NEARBY_VALVES_DEFAULTS } from '../../../domain/constants/gis-patterns.constant';
import { HydraulicValveRepositoryContract } from '../../../domain/contracts/hydraulic-valve.repository.contract';
import { NearbyValvesQuery } from '../../../domain/schemas/request/hydraulic-gis.query';
import { NearbyValveResponse } from '../../../domain/schemas/response/hydraulic-gis.response';

@Injectable()
export class GetNearbyValvesUseCase {
  constructor(
    private readonly valveRepository: HydraulicValveRepositoryContract,
  ) {}

  async execute(
    query: NearbyValvesQuery,
  ): Promise<readonly NearbyValveResponse[]> {
    if (
      typeof query.latitude !== 'number' ||
      !Number.isFinite(query.latitude) ||
      query.latitude < -90 ||
      query.latitude > 90
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'latitude must be a valid number between -90 and 90',
      });
    }

    if (
      typeof query.longitude !== 'number' ||
      !Number.isFinite(query.longitude) ||
      query.longitude < -180 ||
      query.longitude > 180
    ) {
      throw new RpcException({
        statusCode: statusCode.BAD_REQUEST,
        message: 'longitude must be a valid number between -180 and 180',
      });
    }

    const rawRadius =
      query.radiusMeters ?? NEARBY_VALVES_DEFAULTS.RADIUS_METERS;
    const radiusMeters = Math.min(
      NEARBY_VALVES_DEFAULTS.MAX_RADIUS_METERS,
      Math.max(NEARBY_VALVES_DEFAULTS.MIN_RADIUS_METERS, Number(rawRadius)),
    );

    const rawLimit = query.limit ?? NEARBY_VALVES_DEFAULTS.LIMIT;
    const limit = Math.min(
      NEARBY_VALVES_DEFAULTS.MAX_LIMIT,
      Math.max(NEARBY_VALVES_DEFAULTS.MIN_LIMIT, Math.trunc(Number(rawLimit))),
    );

    return this.valveRepository.findNearbyValves({
      latitude: query.latitude,
      longitude: query.longitude,
      radiusMeters,
      limit,
      valveType: query.valveType,
    });
  }
}
