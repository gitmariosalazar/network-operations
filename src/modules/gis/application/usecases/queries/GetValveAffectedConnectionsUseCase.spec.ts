import { RpcException } from '@nestjs/microservices';
import { HydraulicImpactRepositoryContract } from '../../../domain/contracts/hydraulic-impact.repository.contract';
import { ValveAffectedConnectionsResponse } from '../../../domain/schemas/response/hydraulic-gis.response';
import { GetValveAffectedConnectionsUseCase } from './GetValveAffectedConnectionsUseCase';

describe('GetValveAffectedConnectionsUseCase', () => {
  const emptyResponse: ValveAffectedConnectionsResponse = {
    type: 'FeatureCollection',
    summary: {
      requestedValveCodes: ['VREG-40MM-01'],
      matchedValveCodes: ['VREG-40MM-01'],
      affectedZoneIds: [42],
      affectedZoneCodes: ['ZON-042'],
      affectedSectors: ['Sector San Roque'],
      totalAffectedConnections: 0,
      estimatedAffectedPeople: 0,
    },
    features: [],
  };

  it('normalizes, trims, uppercases and deduplicates valve codes before delegating', async () => {
    const repo: jest.Mocked<HydraulicImpactRepositoryContract> = {
      findAffectedConnectionsByValves: jest
        .fn()
        .mockResolvedValue(emptyResponse),
    };
    const useCase = new GetValveAffectedConnectionsUseCase(repo);

    await useCase.execute({
      valveCodes: [' vreg-40mm-01 ', 'VREG-40MM-01', 'vctrl-020'],
    });

    expect(repo.findAffectedConnectionsByValves).toHaveBeenCalledWith({
      valveCodes: ['VREG-40MM-01', 'VCTRL-020'],
      onlyActive: true,
    });
  });

  it('throws RpcException 400 when no valid valve codes are provided', async () => {
    const repo: jest.Mocked<HydraulicImpactRepositoryContract> = {
      findAffectedConnectionsByValves: jest.fn(),
    };
    const useCase = new GetValveAffectedConnectionsUseCase(repo);

    await expect(useCase.execute({ valveCodes: ['   '] })).rejects.toThrow(
      RpcException,
    );
    expect(repo.findAffectedConnectionsByValves).not.toHaveBeenCalled();
  });
});
