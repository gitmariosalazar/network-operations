import { Module } from '@nestjs/common';
import { DatabasePersistenceModule } from '../../../../shared/connections/database/database-persistence.module';
import { GetAllValvesGeoJsonUseCase } from '../../application/usecases/queries/GetAllValvesGeoJsonUseCase';
import { GetControlValvesGeoJsonUseCase } from '../../application/usecases/queries/GetControlValvesGeoJsonUseCase';
import { GetHydraulicMapGeoJsonUseCase } from '../../application/usecases/queries/GetHydraulicMapGeoJsonUseCase';
import { GetNearbyValvesUseCase } from '../../application/usecases/queries/GetNearbyValvesUseCase';
import { GetNetworkMapGeoJsonUseCase } from '../../application/usecases/queries/GetNetworkMapGeoJsonUseCase';
import { GetRegulatingValvesGeoJsonUseCase } from '../../application/usecases/queries/GetRegulatingValvesGeoJsonUseCase';
import { GetScadaTelemetryUseCase } from '../../application/usecases/queries/GetScadaTelemetryUseCase';
import { GetSectorValvesSummaryUseCase } from '../../application/usecases/queries/GetSectorValvesSummaryUseCase';
import { GetValveAffectedConnectionsUseCase } from '../../application/usecases/queries/GetValveAffectedConnectionsUseCase';
import { GetValveByCodeUseCase } from '../../application/usecases/queries/GetValveByCodeUseCase';
import { GetZoningByIdUseCase } from '../../application/usecases/queries/GetZoningByIdUseCase';
import { GetZoningGeoJsonUseCase } from '../../application/usecases/queries/GetZoningGeoJsonUseCase';
import { InterfaceGisRepository } from '../../domain/contracts/gis.interface.repository';
import { HydraulicImpactRepositoryContract } from '../../domain/contracts/hydraulic-impact.repository.contract';
import { HydraulicValveRepositoryContract } from '../../domain/contracts/hydraulic-valve.repository.contract';
import { HydraulicZoningRepositoryContract } from '../../domain/contracts/hydraulic-zoning.repository.contract';
import { GisController } from '../controllers/gis.controller';
import { HydraulicGisController } from '../controllers/hydraulic-gis.controller';
import { GisPostgreSQLPersistence } from '../repositories/postgresql/persistence/gis-postgresql.persistence';
import { HydraulicImpactPostgreSQLPersistence } from '../repositories/postgresql/persistence/hydraulic-impact-postgresql.persistence';
import { HydraulicValvePostgreSQLPersistence } from '../repositories/postgresql/persistence/hydraulic-valve-postgresql.persistence';
import { HydraulicZoningPostgreSQLPersistence } from '../repositories/postgresql/persistence/hydraulic-zoning-postgresql.persistence';

@Module({
  imports: [DatabasePersistenceModule],
  controllers: [GisController, HydraulicGisController],
  providers: [
    GetNetworkMapGeoJsonUseCase,
    GetScadaTelemetryUseCase,
    GetHydraulicMapGeoJsonUseCase,
    GetZoningGeoJsonUseCase,
    GetZoningByIdUseCase,
    GetRegulatingValvesGeoJsonUseCase,
    GetControlValvesGeoJsonUseCase,
    GetAllValvesGeoJsonUseCase,
    GetValveByCodeUseCase,
    GetNearbyValvesUseCase,
    GetSectorValvesSummaryUseCase,
    GetValveAffectedConnectionsUseCase,
    {
      provide: InterfaceGisRepository,
      useClass: GisPostgreSQLPersistence,
    },
    {
      provide: HydraulicZoningRepositoryContract,
      useClass: HydraulicZoningPostgreSQLPersistence,
    },
    {
      provide: HydraulicValveRepositoryContract,
      useClass: HydraulicValvePostgreSQLPersistence,
    },
    {
      provide: HydraulicImpactRepositoryContract,
      useClass: HydraulicImpactPostgreSQLPersistence,
    },
  ],
})
export class GisModule {}
