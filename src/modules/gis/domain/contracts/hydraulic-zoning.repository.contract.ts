import { ZoningFilterQuery } from '../schemas/request/hydraulic-gis.query';
import {
  SectorValvesSummaryResponse,
  ZoningGeoJsonResponse,
  ZoningZoneDetailResponse,
} from '../schemas/response/hydraulic-gis.response';

export abstract class HydraulicZoningRepositoryContract {
  abstract findZoningGeoJson(
    filter: ZoningFilterQuery,
  ): Promise<ZoningGeoJsonResponse>;

  abstract findZoningById(id: number): Promise<ZoningZoneDetailResponse | null>;

  abstract findSectorSummaries(): Promise<
    readonly SectorValvesSummaryResponse[]
  >;
}
