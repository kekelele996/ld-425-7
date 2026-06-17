import { Column, CreateDateColumn, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { QuoteStatus } from '../types/enums';
import { RenovationProject } from './project.entity';
import { DesignPhase } from './designPhase.entity';
import { QuoteItem } from './quoteItem.entity';

@Entity('quotes')
export class Quote {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  projectId: string;

  @ManyToOne(() => RenovationProject, (project) => project.quotes, { onDelete: 'CASCADE' })
  project: RenovationProject;

  @Column()
  designPhaseId: string;

  @ManyToOne(() => DesignPhase, (phase) => phase.quotes, { onDelete: 'CASCADE' })
  designPhase: DesignPhase;

  @Column()
  designerId: string;

  @Column({ type: 'enum', enum: QuoteStatus })
  status: QuoteStatus;

  @Column()
  version: number;

  @Column('decimal', { precision: 12, scale: 2 })
  totalAmount: number;

  @Column('text', { nullable: true })
  remark?: string;

  @Column({ nullable: true })
  ownerConfirmTime?: Date;

  @Column('text', { nullable: true })
  rejectReason?: string;

  @OneToMany(() => QuoteItem, (item) => item.quote, { cascade: true })
  items: QuoteItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
