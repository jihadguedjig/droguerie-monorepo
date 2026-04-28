import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CashService } from "./cash.service";

@Controller("cash")
@UseGuards(JwtAuthGuard)
export class CashController {
  constructor(private readonly cash: CashService) {}

  @Get("registers")
  registers() {
    return this.cash.registers();
  }

  @Get("sessions")
  sessions(@Query("registerId") registerId?: string) {
    return this.cash.sessions(registerId);
  }

  @Post("sessions/open")
  open(@Req() req: { user: { id: string } }, @Body() body: { registerCode: string }) {
    return this.cash.openSession(body.registerCode, req.user.id);
  }

  @Post("sessions/:id/close")
  close(@Req() req: { user: { id: string } }, @Param("id") id: string) {
    return this.cash.closeSession(id, req.user.id);
  }
}
