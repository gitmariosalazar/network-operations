import {
  ControlValveFilterQuery,
  NearbyValvesQuery,
  RegulatingValveFilterQuery,
  UnifiedValveFilterQuery,
} from '../schemas/request/hydraulic-gis.query';
import {
  NearbyValveResponse,
  ValveDetailResponse,
  ValveGeoJsonResponse,
} from '../schemas/response/hydraulic-gis.response';

export abstract class HydraulicValveRepositoryContract {
  abstract findRegulatingValvesGeoJson(
    filter: RegulatingValveFilterQuery,
  ): Promise<ValveGeoJsonResponse>;

  abstract findControlValvesGeoJson(
    filter: ControlValveFilterQuery,
  ): Promise<ValveGeoJsonResponse>;

  abstract findAllValvesGeoJson(
    filter: UnifiedValveFilterQuery,
  ): Promise<ValveGeoJsonResponse>;

  abstract findValveByCode(code: string): Promise<ValveDetailResponse | null>;

  abstract findNearbyValves(
    query: NearbyValvesQuery,
  ): Promise<readonly NearbyValveResponse[]>;
}
