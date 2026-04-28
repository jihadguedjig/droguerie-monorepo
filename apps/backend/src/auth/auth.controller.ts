import { Body, Controller, Get, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { Public } from "../common/decorators/public.decorator";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";

type AuthedReq = { user: { id: string; email: string; role: string; displayName: string | null; permissions?: string[] } };

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("login")
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  me(@Req() req: AuthedReq) {
    return this.auth.getMe(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("me")
  patchMe(@Req() req: AuthedReq, @Body() body: { displayName?: string }) {
    return this.auth.updateDisplayName(req.user.id, body.displayName);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("me/password")
  patchPassword(
    @Req() req: AuthedReq,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    return this.auth.changeOwnPassword(req.user.id, body.currentPassword, body.newPassword);
  }
}
