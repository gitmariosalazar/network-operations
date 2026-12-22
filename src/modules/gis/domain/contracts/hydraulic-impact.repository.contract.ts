import { ValveAffectedConnectionsQuery } from '../schemas/request/hydraulic-gis.query';
import { ValveAffectedConnectionsResponse } from '../schemas/response/hydraulic-gis.response';

export abstract class HydraulicImpactRepositoryContract {
  abstract findAffectedConnectionsByValves(
    query: ValveAffectedConnectionsQuery,
  ): Promise<ValveAffectedConnectionsResponse>;
}
