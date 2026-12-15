import { Module } from "@nestjs/common";

import { QuestionnairesController } from "./questionnaires.controller";
import { QuestionnairesService } from "./services/questionnaires.service";

@Module({
  controllers: [QuestionnairesController],
  providers: [QuestionnairesService],
  exports: [QuestionnairesService],
})
export class QuestionnairesModule {}
