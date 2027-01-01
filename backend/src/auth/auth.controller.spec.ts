import { Test, TestingModule } from '@nestjs/testing';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  const authService = {
    register: jest.fn(),
    login: jest.fn(),
    getProfile: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates profile lookup to AuthService using authenticated user id', async () => {
    const expected = { id: 7, fullName: 'Mona', email: 'mona@test.com' };
    authService.getProfile.mockResolvedValue(expected);

    const result = await controller.getProfile({ user: { id: 7 } });

    expect(authService.getProfile).toHaveBeenCalledWith(7);
    expect(result).toEqual(expected);
  });
});
