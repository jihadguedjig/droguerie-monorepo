import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Public } from "../common/decorators/public.decorator";
import { ProductsService } from "./products.service";

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @Get("search")
  search(@Query("q") q?: string) {
    return this.products.search(q ?? "");
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  list(
    @Query("skip") skip?: string,
    @Query("take") take?: string,
    @Query("search") search?: string,
    @Query("isActive") isActive?: string,
    @Query("categoryId") categoryId?: string,
  ) {
    return this.products.list({
      skip: skip ? Number(skip) : undefined,
      take: take ? Number(take) : undefined,
      search,
      isActive,
      categoryId,
    });
  }

  @Get(":id")
  @UseGuards(JwtAuthGuard)
  findOne(@Param("id") id: string) {
    return this.products.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() body: Parameters<ProductsService["create"]>[0]) {
    return this.products.create(body);
  }

  @Patch(":id")
  @UseGuards(JwtAuthGuard)
  update(@Param("id") id: string, @Body() body: Parameters<ProductsService["update"]>[1]) {
    return this.products.update(id, body);
  }
}
