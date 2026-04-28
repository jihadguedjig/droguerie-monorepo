import { IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateCompanyDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  legalName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  taxId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  rc?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  fiscalIf?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  patent?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  website?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  logoUrl?: string | null;
}
