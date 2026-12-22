import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { GetAllValvesGeoJsonUseCase } from '../../application/usecases/queries/GetAllValvesGeoJsonUseCase';
import { GetControlValvesGeoJsonUseCase } from '../../application/usecases/queries/GetControlValvesGeoJsonUseCase';
import { GetHydraulicMapGeoJsonUseCase } from '../../application/usecases/queries/GetHydraulicMapGeoJsonUseCase';
import { GetNearbyValvesUseCase } from '../../application/usecases/queries/GetNearbyValvesUseCase';
import { GetRegulatingValvesGeoJsonUseCase } from '../../application/usecases/queries/GetRegulatingValvesGeoJsonUseCase';
import { GetSectorValvesSummaryUseCase } from '../../application/usecases/queries/GetSectorValvesSummaryUseCase';
import { GetValveAffectedConnectionsUseCase } from '../../application/usecases/queries/GetValveAffectedConnectionsUseCase';
import { GetValveByCodeUseCase } from '../../application/usecases/queries/GetValveByCodeUseCase';
import { GetZoningByIdUseCase } from '../../application/usecases/queries/GetZoningByIdUseCase';
import { GetZoningGeoJsonUseCase } from '../../application/usecases/queries/GetZoningGeoJsonUseCase';
import { HYDRAULIC_GIS_PATTERNS } from '../../domain/constants/gis-patterns.constant';
import {
  ControlValveFilterQuery,
  HydraulicMapFilterQuery,
  NearbyValvesQuery,
  RegulatingValveFilterQuery,
  UnifiedValveFilterQuery,
  ValveAffectedConnectionsQuery,
  ValveByCodeQuery,
  ZoningByIdQuery,
  ZoningFilterQuery,
} from '../../domain/schemas/request/hydraulic-gis.query';
import {
  HydraulicMapGeoJsonResponse,
  NearbyValveResponse,
  SectorValvesSummaryResponse,
  ValveAffectedConnectionsResponse,
  ValveDetailResponse,
  ValveGeoJsonResponse,
  ZoningGeoJsonResponse,
  ZoningZoneDetailResponse,
} from '../../domain/schemas/response/hydraulic-gis.response';

@Controller()
export class HydraulicGisController {
  constructor(
    private readonly getHydraulicMapGeoJsonUseCase: GetHydraulicMapGeoJsonUseCase,
    private readonly getZoningGeoJsonUseCase: GetZoningGeoJsonUseCase,
    private readonly getZoningByIdUseCase: GetZoningByIdUseCase,
    private readonly getRegulatingValvesGeoJsonUseCase: GetRegulatingValvesGeoJsonUseCase,
    private readonly getControlValvesGeoJsonUseCase: GetControlValvesGeoJsonUseCase,
    private readonly getAllValvesGeoJsonUseCase: GetAllValvesGeoJsonUseCase,
    private readonly getValveByCodeUseCase: GetValveByCodeUseCase,
    private readonly getNearbyValvesUseCase: GetNearbyValvesUseCase,
    private readonly getSectorValvesSummaryUseCase: GetSectorValvesSummaryUseCase,
    private readonly getValveAffectedConnectionsUseCase: GetValveAffectedConnectionsUseCase,
  ) {}

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.MAP)
  async getHydraulicMap(
    @Payload() query?: HydraulicMapFilterQuery,
  ): Promise<HydraulicMapGeoJsonResponse> {
    return this.getHydraulicMapGeoJsonUseCase.execute(query ?? {});
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.ZONING_LIST)
  async getZoningGeoJson(
    @Payload() query?: ZoningFilterQuery,
  ): Promise<ZoningGeoJsonResponse> {
    return this.getZoningGeoJsonUseCase.execute(query ?? {});
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.ZONING_BY_ID)
  async getZoningById(
    @Payload() payload: ZoningByIdQuery,
  ): Promise<ZoningZoneDetailResponse> {
    return this.getZoningByIdUseCase.execute(Number(payload?.id));
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_LIST)
  async getAllValves(
    @Payload() query?: UnifiedValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    return this.getAllValvesGeoJsonUseCase.execute(query ?? {});
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_REGULATING)
  async getRegulatingValves(
    @Payload() query?: RegulatingValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    return this.getRegulatingValvesGeoJsonUseCase.execute(query ?? {});
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_CONTROL)
  async getControlValves(
    @Payload() query?: ControlValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    return this.getControlValvesGeoJsonUseCase.execute(query ?? {});
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_BY_CODE)
  async getValveByCode(
    @Payload() payload: ValveByCodeQuery,
  ): Promise<ValveDetailResponse> {
    return this.getValveByCodeUseCase.execute(payload?.code ?? '');
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_NEARBY)
  async getNearbyValves(
    @Payload() query: NearbyValvesQuery,
  ): Promise<readonly NearbyValveResponse[]> {
    return this.getNearbyValvesUseCase.execute({
      latitude: Number(query?.latitude),
      longitude: Number(query?.longitude),
      radiusMeters:
        query?.radiusMeters !== undefined
          ? Number(query.radiusMeters)
          : undefined,
      limit: query?.limit !== undefined ? Number(query.limit) : undefined,
      valveType: query?.valveType,
    });
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.VALVES_AFFECTED_CONNECTIONS)
  async getValveAffectedConnections(
    @Payload() query: ValveAffectedConnectionsQuery,
  ): Promise<ValveAffectedConnectionsResponse> {
    return this.getValveAffectedConnectionsUseCase.execute({
      valveCodes: query?.valveCodes ?? [],
      onlyActive: query?.onlyActive,
    });
  }

  @MessagePattern(HYDRAULIC_GIS_PATTERNS.SECTORS_SUMMARY)
  async getSectorValvesSummary(): Promise<
    readonly SectorValvesSummaryResponse[]
  > {
    return this.getSectorValvesSummaryUseCase.execute();
  }
}
