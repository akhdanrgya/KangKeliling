export type Point = { lat: number; lng: number };
export type Position = Point & { vendorId: string; seenAt: number };
export type User = { id: string; email: string; name: string | null; vendorId: string | null };
export type Product = { id: string; name: string; description: string; price: number; available: boolean };
export type Vendor = {
  id: string;
  name: string;
  category: string;
  description: string;
  phone: string;
  rating: number | null;
  ratingCount: number;
  priceFrom: number | null;
  productNames: string[];
  /** null artinya sedang tidak keliling. */
  position: Position | null;
};
export type VendorDetail = Vendor & { products: Product[]; myStars: number | null };
