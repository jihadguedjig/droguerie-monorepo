import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import * as multer from "multer";

import { Public } from "../common/decorators/public.decorator";
import { MediaService } from "./media.service";

@Controller("media")
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** Public read for catalogue images (opaque UUID filenames). */
  @Public()
  @Get(":scope/:filename")
  serve(@Param("scope") scope: string, @Param("filename") filename: string) {
    const { stream, mime } = this.media.getFileStream(scope, filename);
    return new StreamableFile(stream, {
      type: mime,
      disposition: "inline",
    });
  }

  @Post("upload")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: multer.memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File | undefined, @Query("scope") scopeRaw: string) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("Fichier image requis");
    }
    const scope = this.media.parseScope(scopeRaw);
    const imageUrl = await this.media.saveUploaded(scope, file);
    return { imageUrl };
  }
}
