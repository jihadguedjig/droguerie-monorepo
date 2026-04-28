import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CategoriesService } from "./categories.service";

@Controller("categories")
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(@Query("search") search?: string) {
    return this.categories.list({ search });
  }

  @Post()
  create(@Body() body: { name: string; parentId?: string | null; imageUrl?: string | null }) {
    return this.categories.create(body);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.categories.findOne(id);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: { name?: string; parentId?: string | null; imageUrl?: string | null },
  ) {
    return this.categories.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.categories.remove(id);
  }
}
