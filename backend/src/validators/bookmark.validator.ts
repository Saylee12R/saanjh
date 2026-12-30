import { z } from 'zod';

export const bookmarkHeritageIdParamSchema = z.object({
  heritageId: z.string().cuid('Invalid heritage item ID'),
});

export type BookmarkHeritageIdParamDto = z.infer<
  typeof bookmarkHeritageIdParamSchema
>;
