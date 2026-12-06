/** A studio's room. One studio = one location, so a room belongs to exactly one
 *  business, and its capacity caps every class held in it. */
export interface Room {
  id: string;
  businessId: string;
  name: string;
  capacity: number;
  amenities: string[];
  /** rupees per session an artist page pays to hold a class here (rent re-cut,
   *  6 Dec 2026); null = not priced */
  rentInr: number | null;
}
