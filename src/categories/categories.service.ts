import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, wrap } from '@mikro-orm/core';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { ReorderCategoriesDto } from './dto/reorder-categories.dto';
import { Category } from '../entities/category.entity';
import { User } from '../entities/user.entity';
import { PREDEFINED_CATEGORIES } from './constants/predefined-categories';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: EntityRepository<Category>,
  ) {}

  async seedPredefinedCategories(user: User): Promise<Category[]> {
    const em = this.categoryRepository.getEntityManager();
    const categories: Category[] = [];

    for (const predefined of PREDEFINED_CATEGORIES) {
      const category = new Category(
        user,
        predefined.name,
        predefined.icon,
        predefined.color,
        predefined.displayOrder,
      );
      category.isDefault = predefined.isDefault ?? false;
      categories.push(category);
      em.persist(category);
    }

    await em.flush();
    return categories;
  }

  async create(
    user: User,
    createCategoryDto: CreateCategoryDto,
  ): Promise<Category> {
    let displayOrder = createCategoryDto.displayOrder;

    if (displayOrder === undefined || displayOrder === null) {
      const existingCategories = await this.categoryRepository.find(
        { user, deletedAt: null },
        { orderBy: { displayOrder: 'DESC' }, limit: 1 },
      );
      displayOrder =
        existingCategories.length > 0
          ? existingCategories[0].displayOrder + 1
          : 0;
    }

    const category = new Category(
      user,
      createCategoryDto.name,
      createCategoryDto.icon,
      createCategoryDto.color,
      displayOrder,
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
    const em = this.categoryRepository.getEntityManager();

    wrap(category).assign(updateCategoryDto);

    // If setting this category as default, unset all others
    if (updateCategoryDto.isDefault === true) {
      const allUserCategories = await this.categoryRepository.find({
        user,
        deletedAt: null,
      });
      for (const cat of allUserCategories) {
        if (cat.id !== id) {
          cat.isDefault = false;
        }
      }
    }

    await em.flush();
    return category;
  }

  async remove(id: string, user: User): Promise<void> {
    const category = await this.findOne(id, user);
    category.deletedAt = new Date();
    await this.categoryRepository.getEntityManager().flush();
  }

  async reorder(
    user: User,
    reorderDto: ReorderCategoriesDto,
  ): Promise<Category[]> {
    const em = this.categoryRepository.getEntityManager();

    await em.transactional(async (em) => {
      const categoryIds = reorderDto.categories.map((c) => c.id);

      const categories = await em.find(Category, {
        id: { $in: categoryIds },
        user,
        deletedAt: null,
      });

      if (categories.length !== categoryIds.length) {
        const foundIds = categories.map((c) => c.id);
        const missingIds = categoryIds.filter((id) => !foundIds.includes(id));
        throw new BadRequestException(
          `One or more categories not found or do not belong to user. Missing IDs: ${missingIds.join(', ')}`,
        );
      }

      for (const categoryOrder of reorderDto.categories) {
        const category = categories.find((c) => c.id === categoryOrder.id);
        if (category) {
          category.displayOrder = categoryOrder.displayOrder;
        }
      }

      await em.flush();
    });

    return this.findAll(user);
  }
}
