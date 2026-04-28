import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { ChequeDirection, ChequeStatus } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ChequesService } from "./cheques.service";

@Controller("cheques")
@UseGuards(JwtAuthGuard)
export class ChequesController {
  constructor(private readonly cheques: ChequesService) {}

  @Get()
  list(
    @Query("status") status?: string,
    @Query("direction") direction?: string,
    @Query("search") search?: string,
  ) {
    return this.cheques.list({ status, direction, search });
  }

  @Post()
  create(
    @Body()
    body: {
      direction: ChequeDirection;
      number: string;
      amount: string;
      bankName?: string | null;
      issueDate?: string | null;
      dueDate?: string | null;
      memo?: string | null;
      status?: ChequeStatus;
    },
  ) {
    return this.cheques.create(body);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.cheques.findOne(id);
  }

  @Patch(":id/status")
  setStatus(@Param("id") id: string, @Body() body: { status: ChequeStatus }) {
    return this.cheques.setStatus(id, body.status);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body()
    body: {
      direction?: ChequeDirection;
      number?: string;
      amount?: string;
      bankName?: string | null;
      issueDate?: string | null;
      dueDate?: string | null;
      memo?: string | null;
      status?: ChequeStatus;
    },
  ) {
    return this.cheques.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.cheques.remove(id);
  }
}
