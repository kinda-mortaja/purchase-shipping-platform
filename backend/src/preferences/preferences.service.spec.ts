import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';

import { PreferencesService } from './preferences.service';
import { Preference } from './schemas/preference.schema';

describe('PreferencesService', () => {
  let service: PreferencesService;

  const findOneChain = { lean: jest.fn() };
  const findOneAndUpdateChain = { lean: jest.fn() };

  const preferenceModel = {
    findOne: jest.fn(() => findOneChain),
    findOneAndUpdate: jest.fn(() => findOneAndUpdateChain),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    preferenceModel.findOne.mockReturnValue(findOneChain);
    preferenceModel.findOneAndUpdate.mockReturnValue(findOneAndUpdateChain);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PreferencesService,
        {
          provide: getModelToken(Preference.name),
          useValue: preferenceModel,
        },
      ],
    }).compile();

    service = module.get<PreferencesService>(PreferencesService);
  });

  it('returns default preferences when none are stored for user', async () => {
    findOneChain.lean.mockResolvedValue(null);

    const result = await service.getForUser(42);

    expect(result).toEqual({
      userId: 42,
      currency: 'USD',
      language: 'ar',
      compactTables: false,
    });
  });

  it('returns stored user preferences from MongoDB', async () => {
    findOneChain.lean.mockResolvedValue({
      userId: 42,
      currency: 'ILS',
      language: 'en',
      compactTables: true,
    });

    const result = await service.getForUser(42);

    expect(result).toEqual({
      userId: 42,
      currency: 'ILS',
      language: 'en',
      compactTables: true,
    });
  });

  it('upserts updated preferences safely', async () => {
    findOneAndUpdateChain.lean.mockResolvedValue({
      userId: 42,
      currency: 'ILS',
      language: 'ar',
      compactTables: true,
    });

    const result = await service.updateForUser(42, {
      currency: 'ILS',
      compactTables: true,
    });

    expect(preferenceModel.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 42 },
      {
        $set: { currency: 'ILS', compactTables: true },
        $setOnInsert: { userId: 42 },
      },
      expect.objectContaining({
        upsert: true,
        returnDocument: 'after',
        runValidators: true,
      }),
    );
    expect(result.currency).toBe('ILS');
    expect(result.compactTables).toBe(true);
  });
});
