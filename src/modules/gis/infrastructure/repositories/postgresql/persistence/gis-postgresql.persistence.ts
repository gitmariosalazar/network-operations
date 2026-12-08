import { Injectable } from '@nestjs/common';
import { InterfaceGisRepository } from '../../../../domain/contracts/gis.interface.repository';
import { MapGeojsonResponse } from '../../../../domain/schemas/response/map-geojson';
import { DatabaseAbstract } from '../../../../../../shared/connections/database/abstract/abstract.database';
import { MapGeojsonSqlResult } from '../../../interfaces/map-geojson.sql.result';
import { GisAdapter } from '../../../adapters/gis.adapter';

import { ScadaTelemetryResponse } from '../../../../domain/schemas/response/scada-telemetry';
import { ScadaTelemetrySqlResult } from '../../../interfaces/scada-telemetry.sql.result';

@Injectable()
export class GisPostgreSQLPersistence implements InterfaceGisRepository {
  constructor(private readonly databaseService: DatabaseAbstract) {}

  async getNetworkMapGeoJson(): Promise<MapGeojsonResponse> {
    const query = /*sql*/ `
      SELECT jsonb_build_object(
          'type',     'FeatureCollection',
          'features', COALESCE(jsonb_agg(features.feature), '[]'::jsonb)
      ) AS map_geojson
      FROM (
          -- ==========================================
          -- 1. INFRASTRUCTURE NODES (Tanques, Plantas, Bombas, Captaciones)
          -- ==========================================
          SELECT jsonb_build_object(
              'type',       'Feature',
              'id',         'tank_' || i.id,
              'geometry',   ST_AsGeoJSON(i.coordenadas)::jsonb,
              'properties', jsonb_build_object(
                  'node_type', cti.codigo,
                  'name', i.nombre,
                  'code', i.codigo,
                  'facility_type', cti.nombre,
                  'color_marker', CASE cti.codigo
                      WHEN 'BOMBEO' THEN '#F97316'
                      WHEN 'PLANTA' THEN '#10B981'
                      WHEN 'TANQUE' THEN '#0EA5E9'
                      WHEN 'CAPTACION' THEN '#059669'
                      ELSE '#64748B'
                  END
              )
          ) AS feature
          FROM hidraulica.instalacion i
          JOIN hidraulica.cat_tipo_instalacion cti ON i.tipo_id = cti.id
          WHERE i.coordenadas IS NOT NULL

          UNION ALL

          -- ==========================================
          -- 2. TRANSMISSION PIPELINES (Facility ---> Facility: ej. Bombeo -> Planta)
          -- ==========================================
          SELECT jsonb_build_object(
              'type',       'Feature',
              'id',         'pipeline_' || ec.id,
              'geometry',   ST_AsGeoJSON(COALESCE(ec.trazado_geom, ST_MakeLine(orig.coordenadas, dest.coordenadas)))::jsonb,
              'properties', jsonb_build_object(
                  'node_type', 'TRANSMISSION_LINK',
                  'name', orig.nombre || ' ➔ ' || dest.nombre,
                  'code', orig.codigo || '-' || dest.codigo,
                  'source', orig.nombre,
                  'source_code', orig.codigo,
                  'source_type', orig_cti.codigo,
                  'destination', dest.nombre,
                  'destination_code', dest.codigo,
                  'destination_type', dest_cti.codigo,
                  'pipeline_material', ec.material,
                  'pipeline_diameter_mm', ec.diametro_mm,
                  'distance_meters', ROUND(COALESCE(ec.longitud_m, ST_Distance(orig.coordenadas::geography, dest.coordenadas::geography))::numeric, 2),
                  'color_marker', CASE orig_cti.codigo
                      WHEN 'BOMBEO' THEN '#F97316'
                      WHEN 'CAPTACION' THEN '#0D9488'
                      ELSE '#2563EB'
                  END
              )
          ) AS feature
          FROM hidraulica.enlace_conduccion ec
          JOIN hidraulica.instalacion orig ON ec.origen_id = orig.id
          JOIN hidraulica.cat_tipo_instalacion orig_cti ON orig.tipo_id = orig_cti.id
          JOIN hidraulica.instalacion dest ON ec.destino_id = dest.id
          JOIN hidraulica.cat_tipo_instalacion dest_cti ON dest.tipo_id = dest_cti.id
          WHERE orig.coordenadas IS NOT NULL AND dest.coordenadas IS NOT NULL

          UNION ALL

          -- ==========================================
          -- 3. CONNECTION POINTS (Houses)
          -- ==========================================
          SELECT jsonb_build_object(
              'type',       'Feature',
              'id',         'connection_' || a.acometida_id,
              'geometry',   ST_AsGeoJSON(a.coordenadas)::jsonb,
              'properties', jsonb_build_object(
                  'node_type', 'CONNECTION',
                  'connection_id', a.acometida_id,
                  'cadastral_key', a.clave_catastral,
                  'supplied_by_tank', i.nombre,
                  'supplier_type', cti.codigo,
                  'sector_id', af.sector_id,
                  'color_marker', '#0000FF'
              )
          ) AS feature
          FROM public.acometida a
          JOIN hidraulica.acometida_fuente af ON a.acometida_id = af.acometida_id
          LEFT JOIN hidraulica.sector_hidrometrico sh ON af.sector_id = sh.id
          JOIN hidraulica.instalacion i ON i.id = COALESCE(af.instalacion_id, sh.instalacion_id)
          JOIN hidraulica.cat_tipo_instalacion cti ON i.tipo_id = cti.id
          WHERE af.es_activa = true AND a.coordenadas IS NOT NULL

          UNION ALL

          -- ==========================================
          -- 4. VIRTUAL LINKS (Tank/Plant ---> House)
          -- ==========================================
          SELECT jsonb_build_object(
              'type',       'Feature',
              'geometry',   ST_AsGeoJSON(ST_MakeLine(i.coordenadas, a.coordenadas))::jsonb,
              'properties', jsonb_build_object(
                  'node_type', 'VIRTUAL_LINK',
                  'source', i.nombre,
                  'destination', a.acometida_id,
                  'distance_meters', ROUND(ST_Distance(i.coordenadas::geography, a.coordenadas::geography)::numeric, 2)
              )
          ) AS feature
          FROM public.acometida a
          JOIN hidraulica.acometida_fuente af ON a.acometida_id = af.acometida_id
          LEFT JOIN hidraulica.sector_hidrometrico sh ON af.sector_id = sh.id
          JOIN hidraulica.instalacion i ON i.id = COALESCE(af.instalacion_id, sh.instalacion_id)
          WHERE af.es_activa = true 
            AND a.coordenadas IS NOT NULL 
            AND i.coordenadas IS NOT NULL

          UNION ALL

          -- ==========================================
          -- 5. HYDRAULIC SECTORS / COVERAGE POLYGONS (hidraulica.sector_hidrometrico)
          --    Usa to_jsonb(s) para campos opcionales (color_hex, descripcion) garantizando
          --    cero fallos incluso antes de aplicar columnas extendidas en BD.
          -- ==========================================
          SELECT jsonb_build_object(
              'type',       'Feature',
              'id',         'sector_' || s.id,
              'geometry',   ST_AsGeoJSON(s.poligono_zona)::jsonb,
              'properties', jsonb_build_object(
                  'node_type', 'HYDRAULIC_SECTOR',
                  'sector_id', s.id,
                  'code', s.codigo,
                  'name', s.nombre,
                  'facility_type', 'Sector Hidráulico (DMA)',
                  'supplied_by_tank', i.nombre,
                  'supplier_type', cti.codigo,
                  'source', i.nombre,
                  'source_code', i.codigo,
                  'description', NULLIF(TRIM(COALESCE(to_jsonb(s)->>'descripcion', '')), ''),
                  'estimated_population', s.poblacion_estimada,
                  'endowment_l_hab_day', s.dotacion_l_hab_dia,
                  'area_hectares', ROUND((ST_Area(s.poligono_zona::geography) / 10000.0)::numeric, 2),
                  'active_connections_count', COALESCE((
                      SELECT COUNT(*)::integer
                      FROM hidraulica.acometida_fuente af_sec
                      WHERE af_sec.es_activa = true
                        AND af_sec.sector_id = s.id
                  ), 0),
                  'color_marker', COALESCE(
                      NULLIF(TRIM(COALESCE(to_jsonb(s)->>'color_hex', '')), ''),
                      '#06B6D4'
                  )
              )
          ) AS feature
          FROM hidraulica.sector_hidrometrico s
          LEFT JOIN hidraulica.instalacion i ON s.instalacion_id = i.id
          LEFT JOIN hidraulica.cat_tipo_instalacion cti ON i.tipo_id = cti.id
          WHERE COALESCE(s.activo, true) = true
            AND s.poligono_zona IS NOT NULL
      ) AS features;
    `;

    const result = await this.databaseService.query<MapGeojsonSqlResult>(query);
    return GisAdapter.toResponse(
      (result[0] as unknown as { map_geojson?: MapGeojsonSqlResult })
        ?.map_geojson || { type: 'FeatureCollection', features: [] },
    );
  }

  async getScadaTelemetry(): Promise<ScadaTelemetryResponse[]> {
    const query = /*sql*/ `
      SELECT 
          i.id AS tank_id,
          i.nombre AS tank_name,
          cti.nombre AS facility_type,
          cei.nombre AS system_status,
          t.capacidad_maxima_m3 AS max_capacity,
          t.nivel_maximo_m AS max_level_m,
          
          -- 1. TELEMETRÍA: Nivel
          (
            SELECT json_build_object(
                'value', ls.valor,
                'unit', cps.unidad_medida,
                'percentage', ROUND((ls.valor / NULLIF(t.nivel_maximo_m, 0)) * 100, 1),
                'timestamp', ls.fecha_hora
            )
            FROM hidraulica.punto_medicion pm
            JOIN hidraulica.cat_parametro_scada cps ON pm.parametro_id = cps.id
            JOIN hidraulica.lectura_scada ls ON ls.punto_medicion_id = pm.id
            WHERE pm.instalacion_id = i.id AND cps.codigo = 'NIVEL'
            ORDER BY ls.fecha_hora DESC LIMIT 1
          ) AS level_telemetry,

          -- 2. TELEMETRÍA: Caudal de Salida
          (
            SELECT json_build_object(
                'value', ls.valor,
                'unit', cps.unidad_medida,
                'timestamp', ls.fecha_hora
            )
            FROM hidraulica.punto_medicion pm
            JOIN hidraulica.cat_parametro_scada cps ON pm.parametro_id = cps.id
            JOIN hidraulica.lectura_scada ls ON ls.punto_medicion_id = pm.id
            WHERE pm.instalacion_id = i.id AND cps.codigo = 'CAUDAL_OUT'
            ORDER BY ls.fecha_hora DESC LIMIT 1
          ) AS flow_telemetry,

          -- 3. TELEMETRÍA: Presión
          (
            SELECT json_build_object(
                'value', ls.valor,
                'unit', cps.unidad_medida,
                'timestamp', ls.fecha_hora
            )
            FROM hidraulica.punto_medicion pm
            JOIN hidraulica.cat_parametro_scada cps ON pm.parametro_id = cps.id
            JOIN hidraulica.lectura_scada ls ON ls.punto_medicion_id = pm.id
            WHERE pm.instalacion_id = i.id AND cps.codigo = 'PRESION'
            ORDER BY ls.fecha_hora DESC LIMIT 1
          ) AS pressure_telemetry

      FROM hidraulica.instalacion i
      JOIN hidraulica.cat_tipo_instalacion cti ON i.tipo_id = cti.id
      JOIN hidraulica.cat_estado_instalacion cei ON i.estado_id = cei.id
      LEFT JOIN hidraulica.tanque_operacion t ON t.instalacion_id = i.id
      ORDER BY cti.nombre, i.nombre ASC;
    `;

    const result = await this.databaseService.query<ScadaTelemetrySqlResult>(query);
    return GisAdapter.toScadaTelemetryResponse(result);
  }
}
