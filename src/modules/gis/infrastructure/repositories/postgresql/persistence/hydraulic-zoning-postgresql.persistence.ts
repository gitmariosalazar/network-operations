import { Injectable } from '@nestjs/common';
import { DatabaseAbstract } from '../../../../../../shared/connections/database/abstract/abstract.database';
import { HydraulicZoningRepositoryContract } from '../../../../domain/contracts/hydraulic-zoning.repository.contract';
import { ZoningFilterQuery } from '../../../../domain/schemas/request/hydraulic-gis.query';
import {
  SectorValvesSummaryResponse,
  ZoningGeoJsonResponse,
  ZoningZoneDetailResponse,
} from '../../../../domain/schemas/response/hydraulic-gis.response';
import { HydraulicGisAdapter } from '../../../adapters/hydraulic-gis.adapter';
import {
  SectorSummaryRowSqlResult,
  ZoningDetailRowSqlResult,
  ZoningRowSqlResult,
} from '../../../interfaces/hydraulic-gis.sql.result';

@Injectable()
export class HydraulicZoningPostgreSQLPersistence
  implements HydraulicZoningRepositoryContract
{
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async findZoningGeoJson(
    filter: ZoningFilterQuery,
  ): Promise<ZoningGeoJsonResponse> {
    const conditions: string[] = [];
    const params: Array<string | number | boolean> = [];

    if (filter.sector) {
      conditions.push('LOWER(z.sector) = LOWER(?)');
      params.push(filter.sector);
    }

    if (filter.onlyPolygons) {
      conditions.push('z.es_poligono = true AND z.geom_poligono IS NOT NULL');
    }

    if (filter.includeAutoClosed === false) {
      conditions.push('z.cerrado_originalmente = true');
    }

    const useLineGeometry = filter.geometryMode === 'line';
    const geometryExpr = useLineGeometry
      ? 'ST_AsGeoJSON(z.wkb_geometry)::jsonb'
      : 'ST_AsGeoJSON(COALESCE(z.geom_poligono, z.wkb_geometry))::jsonb';
    const isPolygonExpr = useLineGeometry
      ? 'false'
      : '(z.geom_poligono IS NOT NULL)';

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = /*sql*/ `
      SELECT
        z.ogc_fid,
        z.fid_origen,
        z.codigo_zona,
        z.name,
        z.sector,
        z.entity,
        z.color_cad,
        z.linetype,
        z.elevation,
        z.es_poligono,
        z.cerrado_originalmente,
        z.fue_autocerrado,
        z.brecha_cierre_m,
        z.area_m2,
        z.perimetro_m,
        z.fuente_archivo,
        ${geometryExpr} AS geometry_json,
        ${isPolygonExpr} AS geometry_is_polygon,
        COALESCE(vr.cnt, 0) AS regulating_valves_count,
        COALESCE(vc.cnt, 0) AS control_valves_count
      FROM hidraulica.zonificacion z
      LEFT JOIN (
        SELECT zonificacion_id, COUNT(*)::integer AS cnt
        FROM hidraulica.valvulas_reguladoras
        WHERE zonificacion_id IS NOT NULL
        GROUP BY zonificacion_id
      ) vr ON vr.zonificacion_id = z.ogc_fid
      LEFT JOIN (
        SELECT zonificacion_id, COUNT(*)::integer AS cnt
        FROM hidraulica.valvula_control
        WHERE zonificacion_id IS NOT NULL
        GROUP BY zonificacion_id
      ) vc ON vc.zonificacion_id = z.ogc_fid
      ${whereClause}
      ORDER BY z.sector ASC, z.ogc_fid ASC;
    `;

    const rows = await this.databaseService.query<ZoningRowSqlResult>(
      sql,
      params,
    );
    return HydraulicGisAdapter.toZoningGeoJsonResponse(rows);
  }

  async findZoningById(id: number): Promise<ZoningZoneDetailResponse | null> {
    const sql = /*sql*/ `
      SELECT
        z.ogc_fid,
        z.fid_origen,
        z.codigo_zona,
        z.name,
        z.sector,
        z.entity,
        z.color_cad,
        z.linetype,
        z.elevation,
        z.es_poligono,
        z.cerrado_originalmente,
        z.fue_autocerrado,
        z.brecha_cierre_m,
        z.area_m2,
        z.perimetro_m,
        z.fuente_archivo,
        ST_AsGeoJSON(COALESCE(z.geom_poligono, z.wkb_geometry))::jsonb AS geometry_json,
        (z.geom_poligono IS NOT NULL) AS geometry_is_polygon,
        ST_Y(ST_Centroid(COALESCE(z.geom_poligono, z.wkb_geometry))) AS centroid_lat,
        ST_X(ST_Centroid(COALESCE(z.geom_poligono, z.wkb_geometry))) AS centroid_lng,
        (
          SELECT COUNT(*)::integer
          FROM hidraulica.valvulas_reguladoras vr
          WHERE vr.zonificacion_id = z.ogc_fid
        ) AS regulating_valves_count,
        (
          SELECT COUNT(*)::integer
          FROM hidraulica.valvula_control vc
          WHERE vc.zonificacion_id = z.ogc_fid
        ) AS control_valves_count,
        COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'hydraulic_sector_id', sh.id,
              'code', sh.codigo,
              'name', sh.nombre,
              'covered_percentage', ROUND(
                (100.0 * ST_Area(ST_Intersection(sh.poligono_zona, z.geom_poligono)::geography)
                / NULLIF(ST_Area(z.geom_poligono::geography), 0))::numeric,
                1
              )
            )
            ORDER BY ST_Area(ST_Intersection(sh.poligono_zona, z.geom_poligono)::geography) DESC
          )
          FROM hidraulica.sector_hidrometrico sh
          WHERE z.geom_poligono IS NOT NULL
            AND COALESCE(sh.activo, true) = true
            AND sh.poligono_zona IS NOT NULL
            AND ST_Intersects(sh.poligono_zona, z.geom_poligono)
            AND ST_Area(ST_Intersection(sh.poligono_zona, z.geom_poligono)::geography) > 0
        ), '[]'::jsonb) AS related_hydraulic_sectors
      FROM hidraulica.zonificacion z
      WHERE z.ogc_fid = ?
      LIMIT 1;
    `;

    const rows = await this.databaseService.query<ZoningDetailRowSqlResult>(
      sql,
      [id],
    );
    if (rows.length === 0) {
      return null;
    }

    return HydraulicGisAdapter.toZoningDetailResponse(rows[0]);
  }

  async findSectorSummaries(): Promise<
    readonly SectorValvesSummaryResponse[]
  > {
    const sql = /*sql*/ `
      WITH reg_by_diam AS (
        SELECT
          sector,
          diametro,
          COUNT(*)::integer AS cnt
        FROM hidraulica.valvulas_reguladoras
        WHERE sector IS NOT NULL
        GROUP BY sector, diametro
      ),
      reg_agg AS (
        SELECT
          sector,
          SUM(cnt)::integer AS total_regulating_valves,
          jsonb_object_agg(diametro, cnt ORDER BY diametro) AS regulating_by_diameter
        FROM reg_by_diam
        GROUP BY sector
      ),
      ctrl_agg AS (
        SELECT
          sector,
          COUNT(*)::integer AS total_control_valves
        FROM hidraulica.valvula_control
        WHERE sector IS NOT NULL
        GROUP BY sector
      )
      SELECT
        z.sector,
        COUNT(DISTINCT z.ogc_fid)::integer AS total_zones,
        COUNT(DISTINCT z.ogc_fid) FILTER (WHERE z.es_poligono)::integer AS polygon_zones,
        COALESCE(r.total_regulating_valves, 0) AS total_regulating_valves,
        COALESCE(r.regulating_by_diameter, '{}'::jsonb) AS regulating_by_diameter,
        COALESCE(c.total_control_valves, 0) AS total_control_valves,
        COALESCE(r.total_regulating_valves, 0) + COALESCE(c.total_control_valves, 0) AS total_valves
      FROM hidraulica.zonificacion z
      LEFT JOIN reg_agg r ON r.sector = z.sector
      LEFT JOIN ctrl_agg c ON c.sector = z.sector
      GROUP BY
        z.sector,
        r.total_regulating_valves,
        r.regulating_by_diameter,
        c.total_control_valves
      ORDER BY z.sector ASC;
    `;

    const rows =
      await this.databaseService.query<SectorSummaryRowSqlResult>(sql);
    return HydraulicGisAdapter.toSectorSummaryResponse(rows);
  }
}
