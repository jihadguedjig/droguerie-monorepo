import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { PrismaModule } from "../prisma/prisma.module";
import { FacturesController } from "./factures.controller";
import { FacturesService } from "./factures.service";

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [FacturesController],
  providers: [FacturesService],
})
export class FacturesModule {}
