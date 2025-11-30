import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, wrap } from '@mikro-orm/core';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from '../entities/category.entity';
import { User } from '../entities/user.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: EntityRepository<Category>,
  ) {}

  async create(
    user: User,
    createCategoryDto: CreateCategoryDto,
  ): Promise<Category> {
    const category = new Category(
      user,
      createCategoryDto.name,
      createCategoryDto.icon,
      createCategoryDto.color,
      createCategoryDto.displayOrder ?? 0,
    );
    await this.categoryRepository.getEntityManager().persistAndFlush(category);
    return category;
  }

  async findAll(user: User): Promise<Category[]> {
    return this.categoryRepository.find(
      { user, deletedAt: null },
      { orderBy: { displayOrder: 'ASC' } },
    );
  }

  async findOne(id: string, user: User): Promise<Category> {
    const category = await this.categoryRepository.findOne({
      id,
      user,
      deletedAt: null,
    });
    if (!category) {
      throw new NotFoundException(`Category with ID "${id}" not found`);
    }
    return category;
  }

  async update(
    id: string,
    updateCategoryDto: UpdateCategoryDto,
    user: User,
  ): Promise<Category> {
    const category = await this.findOne(id, user);
    wrap(category).assign(updateCategoryDto);
    await this.categoryRepository.getEntityManager().flush();
    return category;
  }

  async remove(id: string, user: User): Promise<void> {
    const category = await this.findOne(id, user);
    category.deletedAt = new Date();
    await this.categoryRepository.getEntityManager().flush();
  }
}
