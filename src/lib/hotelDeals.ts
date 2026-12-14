import type { HotelDeal } from "@/components/HotelCard";
import { freeChildLabel, toRoomOptions } from "./booking";
import { extractLowestPrice } from "./mygoApi";

/**
 * A MyGo HotelSearch entry -> the supplier price of its cheapest stay and what the card shows about it
 * (promotion, free child, board, conditions). MyGo prices the whole stay, not one night.
 */
export function toHotelDeal(entry: any): { price: number | null; deal: HotelDeal } {
  const cheapest = toRoomOptions(entry)
    .filter((o) => o.Price > 0)
    .sort((a, b) => a.Price - b.Price)[0];
  const oldPrice = cheapest && cheapest.BasePrice > cheapest.Price + 0.5 ? cheapest.BasePrice : undefined;
  // MyGo's rate when given, otherwise the discount its own prices show
  const rate = parseFloat(entry?.Promotion?.Rate) || (oldPrice ? (1 - cheapest!.Price / oldPrice) * 100 : 0);
  return {
    price: cheapest?.Price ?? extractLowestPrice(entry),
    deal: {
      rate: rate >= 1 ? rate : undefined,
      title: String(entry?.Promotion?.Title ?? "").trim() || undefined,
      freeChild: freeChildLabel(entry?.FreeChild) ?? undefined,
      recommended: Number(entry?.Recommended) > 0,
      oldPrice,
      board: cheapest?.BoardingName || undefined,
      notRefundable: cheapest?.NotRefundable,
      minStay: cheapest?.MinStay ?? undefined,
    },
  };
}

/** A promotion or a free child: what the "Promotions" filter and the Bons plans section show. */
export const isHotelPromo = (deal?: HotelDeal) => !!(deal?.rate || deal?.freeChild);
