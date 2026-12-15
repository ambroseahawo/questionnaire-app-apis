import { Request } from "express";

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import { InvalidateCache } from "@/common/decorators/cache-invalidation.decorator";
import { AuthGuard } from "@/modules/auth/auth.guard";

import { CreateQuestionnaireDto, GetAllQuestionnairesDto, UpdateQuestionnaireDto } from "./dto";
import { QuestionnairesService } from "./services/questionnaires.service";

@Controller("questionnaires")
export class QuestionnairesController {
  constructor(private readonly questionnairesService: QuestionnairesService) {}

  @Post()
  @UseGuards(AuthGuard)
  @InvalidateCache(["questionnaires", "questionnaires/:id", "questionnaires/slug/:slug"])
  async create(@Req() req: Request, @Body() dto: CreateQuestionnaireDto) {
    const userId = req["user"].userId;
    return this.questionnairesService.createQuestionnaire(dto, userId);
  }

  @Get()
  async findAll(@Query() dto: GetAllQuestionnairesDto) {
    return this.questionnairesService.getAllQuestionnaires(dto);
  }

  @Get(":id")
  async findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.questionnairesService.getQuestionnaireById(id);
  }

  @Get("slug/:slug")
  async findBySlug(@Param("slug") slug: string) {
    return this.questionnairesService.getQuestionnaireBySlug(slug);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  @InvalidateCache(["questionnaires", "questionnaires/:id", "questionnaires/slug/:slug"])
  async update(@Req() req: Request, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateQuestionnaireDto) {
    const userId = req["user"].userId;
    return this.questionnairesService.updateQuestionnaire(id, dto, userId);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @InvalidateCache(["questionnaires", "questionnaires/:id", "questionnaires/slug/:slug"])
  async softDelete(@Param("id", ParseUUIDPipe) id: string) {
    return this.questionnairesService.softDeleteQuestionnaire(id);
  }

  @Post(":id/restore")
  @UseGuards(AuthGuard)
  @InvalidateCache(["questionnaires", "questionnaires/:id", "questionnaires/slug/:slug"])
  async restore(@Req() req: Request, @Param("id", ParseUUIDPipe) id: string, @Body() dto?: CreateQuestionnaireDto) {
    const userId = req["user"].userId;
    return this.questionnairesService.restoreQuestionnaire(id, dto, userId);
  }

  @Delete(":id/hard")
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @InvalidateCache(["questionnaires", "questionnaires/:id", "questionnaires/slug/:slug"])
  async hardDelete(@Param("id", ParseUUIDPipe) id: string) {
    return this.questionnairesService.hardDeleteQuestionnaire(id);
  }
}
