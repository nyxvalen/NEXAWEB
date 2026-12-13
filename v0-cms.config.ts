import { z } from 'zod'
import { defaultSchema, defineCollection, defineConfig, fields } from 'v0-cms/config'

export default defineConfig({
  collections: {
    garages: defineCollection({
      label: 'Garage accounts',
      body: false,
      schema: defaultSchema.extend({
        description: z.string().min(1).max(500),
        image: fields.image(),
        code: z.string().min(3).max(20),
        rarity: z.enum(['legendary', 'elite', 'budget']),
        rarityLabel: z.string().min(1).max(40),
        price: z.number().int().positive(),
        level: z.number().int().nonnegative(),
        cash: z.string().min(1).max(40),
        cars: z.number().int().nonnegative(),
        collection: z.string().min(1).max(80),
        inventoryStatus: z.enum(['available', 'soldout']),
      }),
    }),
  },
})
