import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import type { UpdateCompanyDto } from "./dto/update-company.dto";

function normNullable(s: string | null | undefined): string | null | undefined {
  if (s === undefined) {
    return undefined;
  }
  if (s === null) {
    return null;
  }
  const t = s.trim();
  return t.length ? t : null;
}

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(id: string) {
    const row = await this.prisma.company.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        legalName: true,
        taxId: true,
        rc: true,
        fiscalIf: true,
        patent: true,
        address: true,
        phone: true,
        website: true,
        logoUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!row) {
      throw new NotFoundException("Société introuvable");
    }
    return row;
  }

  async update(id: string, dto: UpdateCompanyDto) {
    await this.findOne(id);
    const data: Prisma.CompanyUpdateInput = {};
    if (dto.name !== undefined) {
      const n = dto.name.trim();
      if (!n) {
        throw new BadRequestException("Le nom commercial est obligatoire");
      }
      data.name = n;
    }
    if (dto.legalName !== undefined) {
      data.legalName = normNullable(dto.legalName);
    }
    if (dto.taxId !== undefined) {
      data.taxId = normNullable(dto.taxId);
    }
    if (dto.rc !== undefined) {
      data.rc = normNullable(dto.rc);
    }
    if (dto.fiscalIf !== undefined) {
      data.fiscalIf = normNullable(dto.fiscalIf);
    }
    if (dto.patent !== undefined) {
      data.patent = normNullable(dto.patent);
    }
    if (dto.address !== undefined) {
      data.address = normNullable(dto.address);
    }
    if (dto.phone !== undefined) {
      data.phone = normNullable(dto.phone);
    }
    if (dto.website !== undefined) {
      data.website = normNullable(dto.website);
    }
    if (dto.logoUrl !== undefined) {
      data.logoUrl = normNullable(dto.logoUrl);
    }
    return this.prisma.company.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        legalName: true,
        taxId: true,
        rc: true,
        fiscalIf: true,
        patent: true,
        address: true,
        phone: true,
        website: true,
        logoUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}
