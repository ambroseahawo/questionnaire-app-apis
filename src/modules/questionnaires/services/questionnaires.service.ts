import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { and, eq, isNull, ne, or, SQL, sql } from "drizzle-orm";

import { Questionnaire, questionnaires } from "@/schema";
import { Database, DatabaseService } from "@/shared/database/services/database.service";
import { OffsetPaginationService } from "@/shared/pagination/services/offset-pagination.service";
import { OffsetPaginationResult } from "@/shared/pagination/types";
import { slugify } from "@/utils/formatters";
import { mapDatabaseError } from "@/utils/helpers/database-error-mapper";
import { generateUniqueSlug as generateUniqueSlugHelper } from "@/utils/helpers/generate-slug";
import { validateAndSanitizeDto } from "@/utils/validators";

import { CreateQuestionnaireDto, GetAllQuestionnairesDto, UpdateQuestionnaireDto } from "@/modules/questionnaires/dto";
import { FindQuestionnaireCriteria, FindQuestionnaireOptions } from "@/modules/questionnaires/types";

@Injectable()
export class QuestionnairesService {
  private readonly logger = new Logger(QuestionnairesService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: OffsetPaginationService,
  ) {}

  protected get db(): Database {
    return this.databaseService.db;
  }

  async findQuestionnaire(
    criteria: FindQuestionnaireCriteria,
    options?: FindQuestionnaireOptions,
  ): Promise<Questionnaire | null> {
    const { throwException = true, includeDeleted = false, tx, excludeId } = options || {};
    const db = tx ?? this.db;
    const conditions: (SQL<unknown> | undefined)[] = [];

    if (!includeDeleted) {
      conditions.push(isNull(questionnaires.deletedAt));
    }

    if (criteria.id) {
      conditions.push(eq(questionnaires.id, criteria.id));
    }
    if (criteria.title) {
      conditions.push(eq(sql`lower(${questionnaires.title})`, criteria.title.toLowerCase()));
    }
    if (criteria.slug) {
      conditions.push(eq(questionnaires.slug, criteria.slug));
    }
    if (criteria.createdBy) {
      conditions.push(eq(questionnaires.createdBy, criteria.createdBy));
    }
    if (excludeId) {
      conditions.push(ne(questionnaires.id, excludeId));
    }

    const validConditions = conditions.filter((c): c is SQL<unknown> => c !== undefined);
    const whereClause = validConditions.length > 0 ? and(...validConditions) : undefined;

    try {
      const [questionnaire] = await db.select().from(questionnaires).where(whereClause).limit(1);

      if (questionnaire) {
        return questionnaire;
      }

      if (throwException) {
        throw new NotFoundException("Questionnaire not found");
      }

      return null;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw mapDatabaseError(error, { criteria, options });
    }
  }

  private async validateTitleAvailability(
    title: string,
    userId: string,
    options?: FindQuestionnaireOptions,
  ): Promise<void> {
    const { excludeId, tx } = options || {};
    const existing = await this.findQuestionnaire(
      { title, createdBy: userId },
      { throwException: false, tx, excludeId },
    );

    if (existing) {
      throw new ConflictException("A questionnaire with this title already exists");
    }
  }

  private async generateUniqueSlug(baseSlug: string, options?: { excludeId?: string; tx?: Database }): Promise<string> {
    return await generateUniqueSlugHelper({
      table: questionnaires,
      slugColumn: questionnaires.slug,
      idColumn: questionnaires.id,
      baseSlug,
      db: this.db,
      checkSlugExists: async (slug: string, opts) => {
        const existing = await this.findQuestionnaire({ slug }, { throwException: false, ...opts });
        return !!existing;
      },
      options,
    });
  }

  private async validateQuestionnaireForRestore(id: string): Promise<Questionnaire> {
    const questionnaire = (await this.findQuestionnaire(
      { id },
      { throwException: true, includeDeleted: true },
    )) as Questionnaire;

    if (!questionnaire.deletedAt) {
      throw new BadRequestException("Questionnaire is not set for deletion");
    }

    return questionnaire;
  }

  async createQuestionnaire(dto: CreateQuestionnaireDto, userId: string): Promise<Questionnaire> {
    const sanitizedDto = validateAndSanitizeDto(CreateQuestionnaireDto, dto);
    const baseSlug = slugify(sanitizedDto.title);

    return await this.databaseService.transactionWithRetry(async (tx) => {
      await this.validateTitleAvailability(sanitizedDto.title, userId, { tx });
      const uniqueSlug = await this.generateUniqueSlug(baseSlug, { tx });

      const [questionnaire] = await tx
        .insert(questionnaires)
        .values({
          title: sanitizedDto.title,
          slug: uniqueSlug,
          allowAnonymous: sanitizedDto.allowAnonymous ?? true,
          createdBy: userId,
        })
        .returning();

      this.logger.log(`Questionnaire created: ${questionnaire.id}`);
      return questionnaire;
    });
  }

  async getAllQuestionnaires(dto: GetAllQuestionnairesDto): Promise<OffsetPaginationResult<Questionnaire>> {
    const sanitizedDto = validateAndSanitizeDto(GetAllQuestionnairesDto, dto);
    const conditions: (SQL<unknown> | undefined)[] = [];

    if (!sanitizedDto.includeDeleted) {
      conditions.push(isNull(questionnaires.deletedAt));
    }

    if (sanitizedDto.search) {
      const trimmedSearch = sanitizedDto.search.trim();
      if (trimmedSearch) {
        const searchPattern = `%${trimmedSearch}%`;
        conditions.push(
          or(sql`${questionnaires.title} ILIKE ${searchPattern}`, sql`${questionnaires.slug} ILIKE ${searchPattern}`),
        );
      }
    }

    return await this.paginationService.getPaginatedResults(
      this.db,
      questionnaires,
      sanitizedDto,
      conditions.filter((c): c is SQL<unknown> => c !== undefined),
    );
  }

  async getQuestionnaireById(id: string): Promise<Questionnaire> {
    return (await this.findQuestionnaire({ id }, { throwException: true })) as Questionnaire;
  }

  async getQuestionnaireBySlug(slug: string): Promise<Questionnaire> {
    return (await this.findQuestionnaire({ slug }, { throwException: true })) as Questionnaire;
  }

  async updateQuestionnaire(id: string, dto: UpdateQuestionnaireDto, userId: string): Promise<Questionnaire> {
    const sanitizedDto = validateAndSanitizeDto(UpdateQuestionnaireDto, dto);

    return await this.databaseService.transactionWithRetry(async (tx) => {
      const existingQuestionnaire = await this.findQuestionnaire({ id }, { throwException: true, tx });
      if (!existingQuestionnaire) {
        throw new NotFoundException("Questionnaire not found");
      }

      const updateData: Partial<Questionnaire> = {
        updatedAt: new Date(),
        updatedBy: userId,
      };

      if (sanitizedDto.title) {
        await this.validateTitleAvailability(sanitizedDto.title, existingQuestionnaire.createdBy, {
          excludeId: id,
          tx,
        });
        const baseSlug = slugify(sanitizedDto.title);
        const uniqueSlug = await this.generateUniqueSlug(baseSlug, { excludeId: id, tx });

        updateData.title = sanitizedDto.title;
        updateData.slug = uniqueSlug;
      }

      if (sanitizedDto.allowAnonymous !== undefined) {
        updateData.allowAnonymous = sanitizedDto.allowAnonymous;
      }

      const [questionnaire] = await tx
        .update(questionnaires)
        .set(updateData)
        .where(eq(questionnaires.id, id))
        .returning();

      this.logger.log(`Questionnaire updated: ${questionnaire.id}`);
      return questionnaire;
    });
  }

  async softDeleteQuestionnaire(id: string) {
    const questionnaire = (await this.findQuestionnaire({ id }, { throwException: true })) as Questionnaire;

    if (questionnaire.deletedAt) {
      throw new BadRequestException("Questionnaire is already set for deletion");
    }

    await this.databaseService.softDelete(questionnaires, id);
    this.logger.log(`Questionnaire soft deleted: ${id}`);
  }

  async restoreQuestionnaire(id: string, dto?: CreateQuestionnaireDto, userId?: string): Promise<Questionnaire> {
    const questionnaire = await this.validateQuestionnaireForRestore(id);

    return await this.databaseService.transactionWithRetry(async (tx) => {
      let title: string;
      let baseSlug: string;
      let allowAnonymous: boolean;

      if (dto) {
        const sanitizedDto = validateAndSanitizeDto(CreateQuestionnaireDto, dto);
        title = sanitizedDto.title;
        baseSlug = slugify(sanitizedDto.title);
        allowAnonymous = sanitizedDto.allowAnonymous ?? true;
      } else {
        title = questionnaire.title;
        baseSlug = questionnaire.slug;
        allowAnonymous = questionnaire.allowAnonymous;
      }

      await this.validateTitleAvailability(title, questionnaire.createdBy, { excludeId: id, tx });
      const uniqueSlug = await this.generateUniqueSlug(baseSlug, { excludeId: id, tx });

      const updateData: Partial<Questionnaire> = {
        deletedAt: null,
        updatedAt: new Date(),
      };

      if (userId) {
        updateData.updatedBy = userId;
      }

      if (dto) {
        updateData.title = title;
        updateData.slug = uniqueSlug;
        updateData.allowAnonymous = allowAnonymous;
      } else {
        if (uniqueSlug !== questionnaire.slug) {
          updateData.slug = uniqueSlug;
        }
      }

      const [restored] = await tx.update(questionnaires).set(updateData).where(eq(questionnaires.id, id)).returning();

      this.logger.log(`Questionnaire restored: ${id}`);
      return restored;
    });
  }

  async hardDeleteQuestionnaire(id: string) {
    await this.findQuestionnaire({ id }, { throwException: true });

    await this.databaseService.hardDelete(questionnaires, id);
    this.logger.log(`Questionnaire hard deleted: ${id}`);
  }
}
