import { ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';

import { User, UserRole } from '../users/entities/user.entity';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const queryBuilder = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  const userRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };

  const jwtService = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    userRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    queryBuilder.addSelect.mockReturnThis();
    queryBuilder.where.mockReturnThis();
    jwtService.signAsync.mockResolvedValue('signed-jwt-token');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepository },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new customer and signs a JWT token', async () => {
    userRepository.findOne.mockResolvedValue(null);
    userRepository.create.mockImplementation((input) => input);
    userRepository.save.mockImplementation(async (input) => ({
      id: 10,
      ...input,
    }));

    const result = await service.register({
      fullName: 'Sara Ali',
      email: 'sara@test.com',
      password: 'Password123!',
      phone: '0599000000',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user).toMatchObject({
      id: 10,
      fullName: 'Sara Ali',
      email: 'sara@test.com',
      role: UserRole.CUSTOMER,
    });
  });

  it('rejects duplicate email registration', async () => {
    userRepository.findOne.mockResolvedValue({ id: 1, email: 'sara@test.com' });

    await expect(
      service.register({
        fullName: 'Sara Ali',
        email: 'sara@test.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in an active user with valid password', async () => {
    const passwordHash = await bcrypt.hash('Password123!', 4);
    queryBuilder.getOne.mockResolvedValue({
      id: 5,
      fullName: 'Admin User',
      email: 'admin@test.com',
      phone: null,
      role: UserRole.ADMIN,
      isActive: true,
      passwordHash,
    });

    const result = await service.login({
      email: 'admin@test.com',
      password: 'Password123!',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.role).toBe(UserRole.ADMIN);
  });

  it('rejects login with invalid password', async () => {
    const passwordHash = await bcrypt.hash('Password123!', 4);
    queryBuilder.getOne.mockResolvedValue({
      id: 5,
      email: 'admin@test.com',
      isActive: true,
      passwordHash,
    });

    await expect(
      service.login({
        email: 'admin@test.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('returns active user profile or throws NotFoundException', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 5,
      fullName: 'Admin User',
      email: 'admin@test.com',
      phone: '0599111222',
      role: UserRole.ADMIN,
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });

    const profile = await service.getProfile(5);
    expect(profile).toMatchObject({
      id: 5,
      fullName: 'Admin User',
      email: 'admin@test.com',
      role: UserRole.ADMIN,
    });

    userRepository.findOne.mockResolvedValue(null);
    await expect(service.getProfile(999)).rejects.toThrow(NotFoundException);
  });
});
