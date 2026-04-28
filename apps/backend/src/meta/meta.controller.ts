import { Controller, Get, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Public } from "../common/decorators/public.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { GlobalSearchService } from "./global-search.service";

@Controller("meta")
export class MetaController {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly globalSearch: GlobalSearchService,
  ) {}

  @Public()
  @Get("bootstrap")
  async bootstrap() {
    const defaultCompanyId = this.config.get<string>("DEFAULT_COMPANY_ID") ?? "seed-company";
    const company = await this.prisma.company.findUnique({
      where: { id: defaultCompanyId },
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
      },
    });
    return {
      defaultCompanyId,
      company,
    };
  }

  /** Recherche globale (produits, clients, fournisseurs, ventes, achats, chèques, catégories). */
  @Get("search")
  search(@Query("q") q?: string, @Query("companyId") companyId?: string) {
    return this.globalSearch.search(companyId, q ?? "");
  }
}
