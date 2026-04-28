import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.warehouse.findMany({ orderBy: { code: "asc" } });
  }

  create(data: { code: string; name: string; isDefault?: boolean }) {
    return this.prisma.warehouse.create({
      data: { code: data.code, name: data.name, isDefault: data.isDefault ?? false },
    });
  }

  update(id: string, data: { name?: string; isDefault?: boolean; isActive?: boolean }) {
    return this.prisma.warehouse.update({ where: { id }, data });
  }
}
