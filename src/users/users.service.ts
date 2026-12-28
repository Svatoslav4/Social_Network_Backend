import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from './users.schema.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { PresenceService } from './presence.service.js';

const PUBLIC = 'username displayName bio avatarUrl';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly presence: PresenceService,
  ) {}

  async me(userId: string) {
    const u = await this.users.findById(userId).lean();
    if (!u) throw new NotFoundException();
    return u;
  }

  updateMe(userId: string, dto: UpdateProfileDto) {
    return this.users.findByIdAndUpdate(userId, dto, { new: true }).lean();
  }

  async byId(id: string) {
    const u = await this.users.findById(id).select(PUBLIC).lean();
    if (!u) throw new NotFoundException('Користувача не знайдено');
    return { ...u, ...(await this.presence.status(id)) };
  }

  search(q: string) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return this.users.find({ $or: [{ username: rx }, { displayName: rx }] }).select(PUBLIC).limit(20).lean();
  }

  async follow(userId: string, targetId: string) {
    if (userId === targetId) throw new BadRequestException('Не можна підписатися на себе');
    if (!(await this.users.exists({ _id: targetId }))) throw new NotFoundException();
    await this.users.updateOne({ _id: userId }, { $addToSet: { following: new Types.ObjectId(targetId) } });
  }

  async unfollow(userId: string, targetId: string) {
    await this.users.updateOne({ _id: userId }, { $pull: { following: new Types.ObjectId(targetId) } });
  }

  async followingIds(userId: string): Promise<Types.ObjectId[]> {
    const u = await this.users.findById(userId).select('following').lean();
    return u?.following ?? [];
  }
}