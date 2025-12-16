import { Global, Module } from "@nestjs/common";

import { OffsetPaginationService } from "@/shared/pagination/services/offset-pagination.service";

@Global()
@Module({
  providers: [OffsetPaginationService],
  exports: [OffsetPaginationService],
})
export class PaginationModule {}
