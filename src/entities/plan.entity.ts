import { Entity, Property, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';

@Entity({ tableName: 'plans' })
export class Plan extends BaseEntity {
  @Property({ nullable: true, unique: true })
  rcProductId?: string;

  @Property()
  name: string;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  price: number;

  @Property()
  ocrLimit: number;

  @Property()
  voiceLimit: number;

  @Property()
  durationDays: number;

  @Property({ type: types.json, nullable: true })
  features?: string[];

  constructor(
    name: string,
    price: number,
    ocrLimit: number,
    voiceLimit: number,
    durationDays: number,
  ) {
    super();
    this.name = name;
    this.price = price;
    this.ocrLimit = ocrLimit;
    this.voiceLimit = voiceLimit;
    this.durationDays = durationDays;
  }
}
