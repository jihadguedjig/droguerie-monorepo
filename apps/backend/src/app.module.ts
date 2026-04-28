import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller";
import { AdminModule } from "./admin/admin.module";
import { AuthModule } from "./auth/auth.module";
import { JwtAuthGuard } from "./auth/jwt-auth.guard";
import { CategoriesModule } from "./categories/categories.module";
import { CompaniesModule } from "./companies/companies.module";
import { CashModule } from "./cash/cash.module";
import { ChequesModule } from "./cheques/cheques.module";
import { FacturesModule } from "./factures/factures.module";
import { ClientsModule } from "./clients/clients.module";
import { CommonModule } from "./common/common.module";
import { MediaModule } from "./media/media.module";
import { MetaModule } from "./meta/meta.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProductsModule } from "./products/products.module";
import { PurchasesModule } from "./purchases/purchases.module";
import { SalesModule } from "./sales/sales.module";
import { StockModule } from "./stock/stock.module";
import { SuppliersModule } from "./suppliers/suppliers.module";
import { WarehousesModule } from "./warehouses/warehouses.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CommonModule,
    AuthModule,
    AdminModule,
    MetaModule,
    CompaniesModule,
    MediaModule,
    CategoriesModule,
    ProductsModule,
    WarehousesModule,
    ClientsModule,
    SuppliersModule,
    StockModule,
    SalesModule,
    PurchasesModule,
    CashModule,
    ChequesModule,
    FacturesModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
