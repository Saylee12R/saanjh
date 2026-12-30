import { z } from 'zod';

export const waypointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: z.string().trim().max(120).optional(),
});

export const routeRequestSchema = z.object({
  waypoints: z
    .array(waypointSchema)
    .min(2, 'At least 2 waypoints are required to calculate a route')
    .max(15, 'At most 15 waypoints are supported per route'),
  profile: z
    .enum(['driving-car', 'foot-walking'])
    .optional()
    .default('driving-car'),
});

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(150),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 5))
    .pipe(z.number().int().min(1).max(10)),
});

export type WaypointDto = z.infer<typeof waypointSchema>;
export type RouteRequestDto = z.infer<typeof routeRequestSchema>;
export type GeocodeQueryDto = z.infer<typeof geocodeQuerySchema>;
