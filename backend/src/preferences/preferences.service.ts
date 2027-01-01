import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { Preference } from './schemas/preference.schema';

export interface UserPreferencesResponse {
  userId: number;
  currency: 'USD' | 'ILS';
  language: 'ar' | 'en';
  compactTables: boolean;
}

const DEFAULT_PREFERENCES = {
  currency: 'USD' as const,
  language: 'ar' as const,
  compactTables: false,
};

@Injectable()
export class PreferencesService {
  constructor(
    @InjectModel(Preference.name)
    private readonly preferenceModel: Model<Preference>,
  ) {}

  async getForUser(userId: number): Promise<UserPreferencesResponse> {
    const existing = await this.preferenceModel.findOne({ userId }).lean();

    if (!existing) {
      return {
        userId,
        ...DEFAULT_PREFERENCES,
      };
    }

    return {
      userId: existing.userId,
      currency: (existing.currency as 'USD' | 'ILS') ?? DEFAULT_PREFERENCES.currency,
      language: (existing.language as 'ar' | 'en') ?? DEFAULT_PREFERENCES.language,
      compactTables: Boolean(existing.compactTables),
    };
  }

  async updateForUser(
    userId: number,
    dto: UpdatePreferencesDto,
  ): Promise<UserPreferencesResponse> {
    const updated = await this.preferenceModel
      .findOneAndUpdate(
        { userId },
        {
          $set: dto,
          $setOnInsert: { userId },
        },
        {
          upsert: true,
          returnDocument: 'after',
          setDefaultsOnInsert: true,
          runValidators: true,
        },
      )
      .lean();

    return {
      userId: updated?.userId ?? userId,
      currency: (updated?.currency as 'USD' | 'ILS') ?? DEFAULT_PREFERENCES.currency,
      language: (updated?.language as 'ar' | 'en') ?? DEFAULT_PREFERENCES.language,
      compactTables: Boolean(updated?.compactTables),
    };
  }
}
