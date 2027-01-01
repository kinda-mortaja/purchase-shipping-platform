import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuthUser } from '../common/auth-user';
import { User, UserRole } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findAll(currentUser: AuthUser, role?: UserRole) {
    if (currentUser.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admin can list users');
    }

    if (role && !Object.values(UserRole).includes(role)) {
      throw new BadRequestException('Invalid role filter');
    }

    return this.userRepository.find({
      where: role ? { role, isActive: true } : undefined,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async updateRole(id: number, role: UserRole, currentUser: AuthUser) {
    if (currentUser.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admin can change user roles');
    }

    if (id === currentUser.id && role !== UserRole.ADMIN) {
      throw new BadRequestException('Admin cannot remove their own admin role');
    }

    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.role = role;
    const saved = await this.userRepository.save(user);

    return {
      id: saved.id,
      fullName: saved.fullName,
      email: saved.email,
      phone: saved.phone,
      role: saved.role,
      isActive: saved.isActive,
    };
  }
}
