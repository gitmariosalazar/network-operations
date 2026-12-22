import { Injectable } from '@nestjs/common';
import { DatabaseAbstract } from '../../../../../../shared/connections/database/abstract/abstract.database';
import { HydraulicImpactRepositoryContract } from '../../../../domain/contracts/hydraulic-impact.repository.contract';
import { ValveAffectedConnectionsQuery } from '../../../../domain/schemas/request/hydraulic-gis.query';
import { ValveAffectedConnectionsResponse } from '../../../../domain/schemas/response/hydraulic-gis.response';
import { HydraulicGisAdapter } from '../../../adapters/hydraulic-gis.adapter';
import {
  AffectedConnectionRowSqlResult,
  MatchedValveZoneSqlResult,
} from '../../../interfaces/hydraulic-gis.sql.result';

@Injectable()
export class HydraulicImpactPostgreSQLPersistence
  implements HydraulicImpactRepositoryContract
{
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async findAffectedConnectionsByValves(
    query: ValveAffectedConnectionsQuery,
  ): Promise<ValveAffectedConnectionsResponse> {
    const valveCodes = query.valveCodes;
    const onlyActive = query.onlyActive ?? true;

    const placeholders = valveCodes.map(() => '?').join(', ');

    // 1. Resolve all matched valves (regulating + control) and their valid zoning polygons
    const matchedValvesSql = /*sql*/ `
      SELECT
        v.valve_code,
        z.ogc_fid AS zonificacion_id,
        z.codigo_zona,
        z.sector
      FROM (
        SELECT UPPER(codigo) AS valve_code, zonificacion_id
        FROM hidraulica.valvulas_reguladoras
        WHERE UPPER(codigo) IN (${placeholders})
          AND zonificacion_id IS NOT NULL

        UNION ALL

        SELECT UPPER(codigo) AS valve_code, zonificacion_id
        FROM hidraulica.valvula_control
        WHERE UPPER(codigo) IN (${placeholders})
          AND zonificacion_id IS NOT NULL
      ) v
      JOIN hidraulica.zonificacion z
        ON z.ogc_fid = v.zonificacion_id
       AND z.geom_poligono IS NOT NULL
      ORDER BY z.ogc_fid ASC, v.valve_code ASC;
    `;

    const matchedValves =
      await this.databaseService.query<MatchedValveZoneSqlResult>(
        matchedValvesSql,
        [...valveCodes, ...valveCodes],
      );

    if (matchedValves.length === 0) {
      return HydraulicGisAdapter.toAffectedConnectionsResponse(
        valveCodes,
        [],
        [],
      );
    }

    // 2. Fetch all geolocated connections inside the affected zoning polygons
    const activeCondition = onlyActive
      ? 'AND COALESCE(a.estado, false) = true AND COALESCE(a.estado_id, 1) = 1'
      : '';

    const connectionsSql = /*sql*/ `
      WITH matched_zones AS (
        SELECT
          z.ogc_fid AS zone_id,
          z.codigo_zona AS zone_code,
          z.sector,
          z.geom_poligono,
          array_agg(DISTINCT v.valve_code ORDER BY v.valve_code) AS closed_valve_codes
        FROM (
          SELECT UPPER(codigo) AS valve_code, zonificacion_id
          FROM hidraulica.valvulas_reguladoras
          WHERE UPPER(codigo) IN (${placeholders})
            AND zonificacion_id IS NOT NULL

          UNION ALL

          SELECT UPPER(codigo) AS valve_code, zonificacion_id
          FROM hidraulica.valvula_control
          WHERE UPPER(codigo) IN (${placeholders})
            AND zonificacion_id IS NOT NULL
        ) v
        JOIN hidraulica.zonificacion z
          ON z.ogc_fid = v.zonificacion_id
         AND z.geom_poligono IS NOT NULL
        GROUP BY z.ogc_fid, z.codigo_zona, z.sector, z.geom_poligono
      )
      SELECT DISTINCT ON (a.acometida_id)
        a.acometida_id,
        a.clave_catastral,
        a.numero_medidor,
        a.direccion,
        a.referencia,
        a.numero_personas,
        cea.nombre AS estado_nombre,
        (COALESCE(a.estado, false) = true AND COALESCE(a.estado_id, 1) = 1) AS is_active,
        mz.zone_id,
        mz.zone_code,
        mz.sector,
        inst.nombre AS supplied_by_tank,
        mz.closed_valve_codes,
        ST_Y(a.coordenadas) AS latitude,
        ST_X(a.coordenadas) AS longitude,
        ST_AsGeoJSON(a.coordenadas)::jsonb AS geometry_json
      FROM matched_zones mz
      JOIN public.acometida a
        ON a.coordenadas IS NOT NULL
       AND ST_Contains(mz.geom_poligono, a.coordenadas)
       ${activeCondition}
      LEFT JOIN public.cat_estados_acometida cea
        ON cea.id_estado = a.estado_id
      LEFT JOIN hidraulica.acometida_fuente af
        ON af.acometida_id = a.acometida_id
       AND af.es_activa = true
      LEFT JOIN hidraulica.sector_hidrometrico sh
        ON sh.id = af.sector_id
      LEFT JOIN hidraulica.instalacion inst
        ON inst.id = COALESCE(af.instalacion_id, sh.instalacion_id)
      ORDER BY a.acometida_id ASC, mz.zone_id ASC;
    `;

    const connectionRows =
      await this.databaseService.query<AffectedConnectionRowSqlResult>(
        connectionsSql,
        [...valveCodes, ...valveCodes],
      );

    return HydraulicGisAdapter.toAffectedConnectionsResponse(
      valveCodes,
      matchedValves,
      connectionRows,
    );
  }
}
