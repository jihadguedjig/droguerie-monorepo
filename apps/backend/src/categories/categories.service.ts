import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list(params?: { search?: string }) {
    const s = params?.search?.trim();
    return this.prisma.category.findMany({
      where: s ? { name: { contains: s } } : {},
      orderBy: { name: "asc" },
    });
  }

  async findOne(id: string) {
    const row = await this.prisma.category.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException("Category not found");
    }
    return row;
  }

  create(data: { name: string; parentId?: string | null; imageUrl?: string | null }) {
    return this.prisma.category.create({
      data: {
        name: data.name,
        parentId: data.parentId ?? null,
        imageUrl: data.imageUrl?.trim() || null,
      },
    });
  }

  update(id: string, data: { name?: string; parentId?: string | null; imageUrl?: string | null }) {
    return this.prisma.category.update({
      where: { id },
      data: {
        ...(data.name != null ? { name: data.name } : {}),
        ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl?.trim() || null } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.category.delete({ where: { id } });
  }
}
