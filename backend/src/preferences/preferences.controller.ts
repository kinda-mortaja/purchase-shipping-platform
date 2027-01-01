import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { PreferencesService } from './preferences.service';

@UseGuards(JwtAuthGuard)
@Controller('preferences')
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  getMyPreferences(@Req() req: any) {
    return this.preferencesService.getForUser(req.user.id);
  }

  @Patch()
  updateMyPreferences(
    @Req() req: any,
    @Body() updatePreferencesDto: UpdatePreferencesDto,
  ) {
    return this.preferencesService.updateForUser(
      req.user.id,
      updatePreferencesDto,
    );
  }
}
