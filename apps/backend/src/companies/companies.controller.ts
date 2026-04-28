import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CompaniesService } from "./companies.service";
import { UpdateCompanyDto } from "./dto/update-company.dto";

@Controller("companies")
@UseGuards(JwtAuthGuard)
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.companies.findOne(id);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: UpdateCompanyDto) {
    return this.companies.update(id, body);
  }
}
