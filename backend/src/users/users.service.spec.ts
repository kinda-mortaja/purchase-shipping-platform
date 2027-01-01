import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { User, UserRole } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN };
  const customer = { id: 3, email: 'cust@test.com', role: UserRole.CUSTOMER };

  const userRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: userRepository },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('allows admin to list active agents and blocks non-admins', async () => {
    await expect(service.findAll(customer)).rejects.toThrow(ForbiddenException);

    userRepository.find.mockResolvedValue([
      { id: 2, fullName: 'Lina', role: UserRole.AGENT },
    ]);

    const result = await service.findAll(admin, UserRole.AGENT);
    expect(result).toHaveLength(1);
    expect(userRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { role: UserRole.AGENT, isActive: true },
      }),
    );
  });

  it('prevents admin from demoting themselves and updates other user roles', async () => {
    await expect(
      service.updateRole(1, UserRole.CUSTOMER, admin),
    ).rejects.toThrow(BadRequestException);

    userRepository.findOne.mockResolvedValue({
      id: 3,
      fullName: 'Sara',
      email: 'sara@test.com',
      phone: null,
      role: UserRole.CUSTOMER,
      isActive: true,
    });
    userRepository.save.mockImplementation(async (user) => user);

    const updated = await service.updateRole(3, UserRole.AGENT, admin);
    expect(updated.role).toBe(UserRole.AGENT);
  });
});
