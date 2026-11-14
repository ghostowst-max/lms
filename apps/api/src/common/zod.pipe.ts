import { ArgumentMetadata, BadRequestException, PipeTransform } from '@nestjs/common';
import { ZodType, ZodTypeDef } from 'zod';

/** Valide et transforme l entree avec un schema Zod ; toute entree invalide donne un 400. */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(value: unknown, _meta: ArgumentMetadata): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Entree invalide',
        errors: result.error.issues.map((i) => ({ champ: i.path.join('.'), message: i.message })),
      });
    }
    return result.data;
  }
}
