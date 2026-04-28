import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "../prisma/prisma.module";
import { GlobalSearchService } from "./global-search.service";
import { MetaController } from "./meta.controller";

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [MetaController],
  providers: [GlobalSearchService],
})
export class MetaModule {}
