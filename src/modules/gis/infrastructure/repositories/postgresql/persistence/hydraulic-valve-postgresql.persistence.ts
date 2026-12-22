import { Injectable } from '@nestjs/common';
import { DatabaseAbstract } from '../../../../../../shared/connections/database/abstract/abstract.database';
import { HydraulicValveRepositoryContract } from '../../../../domain/contracts/hydraulic-valve.repository.contract';
import {
  ControlValveFilterQuery,
  NearbyValvesQuery,
  RegulatingValveFilterQuery,
  UnifiedValveFilterQuery,
} from '../../../../domain/schemas/request/hydraulic-gis.query';
import {
  NearbyValveResponse,
  ValveDetailResponse,
  ValveGeoJsonResponse,
} from '../../../../domain/schemas/response/hydraulic-gis.response';
import { HydraulicGisAdapter } from '../../../adapters/hydraulic-gis.adapter';
import {
  NearbyValveRowSqlResult,
  ValveRowSqlResult,
} from '../../../interfaces/hydraulic-gis.sql.result';

@Injectable()
export class HydraulicValvePostgreSQLPersistence
  implements HydraulicValveRepositoryContract
{
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async findRegulatingValvesGeoJson(
    filter: RegulatingValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    const conditions: string[] = [];
    const params: Array<string | number | boolean> = [];

    if (filter.sector) {
      conditions.push('LOWER(vr.sector) = LOWER(?)');
      params.push(filter.sector);
    }

    if (filter.zoneId !== undefined) {
      conditions.push('vr.zonificacion_id = ?');
      params.push(filter.zoneId);
    }

    if (filter.diameterMm !== undefined) {
      conditions.push('vr.diametro_mm = ?');
      params.push(filter.diameterMm);
    }

    const geometryColumn =
      filter.geometryMode === 'symbol' ? 'vr.wkb_geometry' : 'vr.geom_punto';
    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = /*sql*/ `
      SELECT
        'regulating'::text AS valve_type,
        vr.ogc_fid,
        vr.fid_origen,
        vr.codigo,
        vr.name,
        vr.diametro,
        vr.diametro_mm,
        vr.entity,
        vr.elevation,
        vr.sector,
        vr.zonificacion_id,
        z.codigo_zona AS zone_code,
        ST_Y(vr.geom_punto) AS latitude,
        ST_X(vr.geom_punto) AS longitude,
        vr.en_borde_zona,
        vr.distancia_zona_m,
        vr.fuente_archivo,
        ST_AsGeoJSON(${geometryColumn})::jsonb AS geometry_json
      FROM hidraulica.valvulas_reguladoras vr
      LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vr.zonificacion_id
      ${whereClause}
      ORDER BY vr.diametro_mm ASC, vr.ogc_fid ASC;
    `;

    const rows = await this.databaseService.query<ValveRowSqlResult>(
      sql,
      params,
    );
    return HydraulicGisAdapter.toValveGeoJsonResponse(rows);
  }

  async findControlValvesGeoJson(
    filter: ControlValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    const conditions: string[] = [];
    const params: Array<string | number | boolean> = [];

    if (filter.sector) {
      conditions.push('LOWER(vc.sector) = LOWER(?)');
      params.push(filter.sector);
    }

    if (filter.zoneId !== undefined) {
      conditions.push('vc.zonificacion_id = ?');
      params.push(filter.zoneId);
    }

    if (filter.onlyOnBoundary) {
      conditions.push('vc.en_borde_zona = true');
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = /*sql*/ `
      SELECT
        'control'::text AS valve_type,
        vc.ogc_fid,
        vc.fid_origen,
        vc.codigo,
        vc.name,
        NULL::varchar AS diametro,
        NULL::integer AS diametro_mm,
        NULL::varchar AS entity,
        NULL::double precision AS elevation,
        vc.sector,
        vc.zonificacion_id,
        z.codigo_zona AS zone_code,
        ST_Y(vc.wkb_geometry) AS latitude,
        ST_X(vc.wkb_geometry) AS longitude,
        vc.en_borde_zona,
        vc.distancia_zona_m,
        vc.fuente_archivo,
        ST_AsGeoJSON(vc.wkb_geometry)::jsonb AS geometry_json
      FROM hidraulica.valvula_control vc
      LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vc.zonificacion_id
      ${whereClause}
      ORDER BY vc.ogc_fid ASC;
    `;

    const rows = await this.databaseService.query<ValveRowSqlResult>(
      sql,
      params,
    );
    return HydraulicGisAdapter.toValveGeoJsonResponse(rows);
  }

  async findAllValvesGeoJson(
    filter: UnifiedValveFilterQuery,
  ): Promise<ValveGeoJsonResponse> {
    if (filter.valveType === 'regulating') {
      return this.findRegulatingValvesGeoJson({
        sector: filter.sector,
        zoneId: filter.zoneId,
        diameterMm: filter.diameterMm,
        geometryMode: 'point',
      });
    }

    if (filter.valveType === 'control') {
      return this.findControlValvesGeoJson({
        sector: filter.sector,
        zoneId: filter.zoneId,
      });
    }

    const [regulating, control] = await Promise.all([
      this.findRegulatingValvesGeoJson({
        sector: filter.sector,
        zoneId: filter.zoneId,
        diameterMm: filter.diameterMm,
        geometryMode: 'point',
      }),
      filter.diameterMm !== undefined
        ? Promise.resolve({
            type: 'FeatureCollection' as const,
            features: [],
          })
        : this.findControlValvesGeoJson({
            sector: filter.sector,
            zoneId: filter.zoneId,
          }),
    ]);

    return {
      type: 'FeatureCollection',
      features: [...regulating.features, ...control.features],
    };
  }

  async findValveByCode(code: string): Promise<ValveDetailResponse | null> {
    const sql = /*sql*/ `
      SELECT *
      FROM (
        SELECT
          'regulating'::text AS valve_type,
          vr.ogc_fid,
          vr.fid_origen,
          vr.codigo,
          vr.name,
          vr.diametro,
          vr.diametro_mm,
          vr.entity,
          vr.elevation,
          vr.sector,
          vr.zonificacion_id,
          z.codigo_zona AS zone_code,
          ST_Y(vr.geom_punto) AS latitude,
          ST_X(vr.geom_punto) AS longitude,
          vr.en_borde_zona,
          vr.distancia_zona_m,
          vr.fuente_archivo,
          ST_AsGeoJSON(vr.geom_punto)::jsonb AS geometry_json
        FROM hidraulica.valvulas_reguladoras vr
        LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vr.zonificacion_id
        WHERE UPPER(vr.codigo) = UPPER(?)

        UNION ALL

        SELECT
          'control'::text AS valve_type,
          vc.ogc_fid,
          vc.fid_origen,
          vc.codigo,
          vc.name,
          NULL::varchar AS diametro,
          NULL::integer AS diametro_mm,
          NULL::varchar AS entity,
          NULL::double precision AS elevation,
          vc.sector,
          vc.zonificacion_id,
          z.codigo_zona AS zone_code,
          ST_Y(vc.wkb_geometry) AS latitude,
          ST_X(vc.wkb_geometry) AS longitude,
          vc.en_borde_zona,
          vc.distancia_zona_m,
          vc.fuente_archivo,
          ST_AsGeoJSON(vc.wkb_geometry)::jsonb AS geometry_json
        FROM hidraulica.valvula_control vc
        LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vc.zonificacion_id
        WHERE UPPER(vc.codigo) = UPPER(?)
      ) unified
      LIMIT 1;
    `;

    const rows = await this.databaseService.query<ValveRowSqlResult>(sql, [
      code,
      code,
    ]);
    if (rows.length === 0) {
      return null;
    }

    return HydraulicGisAdapter.toValveDetailResponse(rows[0]);
  }

  async findNearbyValves(
    query: NearbyValvesQuery,
  ): Promise<readonly NearbyValveResponse[]> {
    const params: Array<string | number> = [];
    const subqueries: string[] = [];

    if (!query.valveType || query.valveType === 'regulating') {
      subqueries.push(/*sql*/ `
        SELECT
          'regulating'::text AS valve_type,
          vr.ogc_fid,
          vr.fid_origen,
          vr.codigo,
          vr.name,
          vr.diametro,
          vr.diametro_mm,
          vr.entity,
          vr.elevation,
          vr.sector,
          vr.zonificacion_id,
          z.codigo_zona AS zone_code,
          ST_Y(vr.geom_punto) AS latitude,
          ST_X(vr.geom_punto) AS longitude,
          vr.en_borde_zona,
          vr.distancia_zona_m,
          vr.fuente_archivo,
          ST_AsGeoJSON(vr.geom_punto)::jsonb AS geometry_json,
          ST_Distance(
            vr.geom_punto::geography,
            ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
          ) AS distance_meters
        FROM hidraulica.valvulas_reguladoras vr
        LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vr.zonificacion_id
        WHERE ST_DWithin(
          vr.geom_punto::geography,
          ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
          ?
        )
      `);
      params.push(
        query.longitude,
        query.latitude,
        query.longitude,
        query.latitude,
        query.radiusMeters ?? 500,
      );
    }

    if (!query.valveType || query.valveType === 'control') {
      subqueries.push(/*sql*/ `
        SELECT
          'control'::text AS valve_type,
          vc.ogc_fid,
          vc.fid_origen,
          vc.codigo,
          vc.name,
          NULL::varchar AS diametro,
          NULL::integer AS diametro_mm,
          NULL::varchar AS entity,
          NULL::double precision AS elevation,
          vc.sector,
          vc.zonificacion_id,
          z.codigo_zona AS zone_code,
          ST_Y(vc.wkb_geometry) AS latitude,
          ST_X(vc.wkb_geometry) AS longitude,
          vc.en_borde_zona,
          vc.distancia_zona_m,
          vc.fuente_archivo,
          ST_AsGeoJSON(vc.wkb_geometry)::jsonb AS geometry_json,
          ST_Distance(
            vc.wkb_geometry::geography,
            ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
          ) AS distance_meters
        FROM hidraulica.valvula_control vc
        LEFT JOIN hidraulica.zonificacion z ON z.ogc_fid = vc.zonificacion_id
        WHERE ST_DWithin(
          vc.wkb_geometry::geography,
          ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
          ?
        )
      `);
      params.push(
        query.longitude,
        query.latitude,
        query.longitude,
        query.latitude,
        query.radiusMeters ?? 500,
      );
    }

    params.push(query.limit ?? 20);

    const sql = /*sql*/ `
      SELECT *
      FROM (
        ${subqueries.join('\nUNION ALL\n')}
      ) nearby
      ORDER BY nearby.distance_meters ASC
      LIMIT ?;
    `;

    const rows = await this.databaseService.query<NearbyValveRowSqlResult>(
      sql,
      params,
    );
    return rows.map((row) => HydraulicGisAdapter.toNearbyValveResponse(row));
  }
}
