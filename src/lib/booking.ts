
const pad = (n: number) => String(n).padStart(2, "0");

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISO = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const diffDays = (a: string, b: string) =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);

export const isISO = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(fromISO(s)) === s;

export const todayISO = () => toISO(new Date());

/* ------------------------------- Date ranges ------------------------------ */
export interface DateRange {
  from?: string;
  to?: string;
}

export interface RangeRules {
  /** Minimum length: 1 for hotels (one night), 0 to allow same-day ranges */
  minNights?: number;
  /** Maximum length of the range */
  maxNights?: number;
}

export const MAX_NIGHTS = 30;

/**
 * What a click on `day` does to the current range:
 * 1st click = start, 2nd click = end; clicking before the start (or too close to it)
 * starts over from that day; a too-long range is cut to the maximum.
 */
export function pickDay(range: DateRange, day: string, rules: RangeRules = {}): DateRange {
  const { minNights = 1, maxNights = MAX_NIGHTS } = rules;
  const { from, to } = range;
  if (!from || to) return { from: day };
  const length = diffDays(from, day);
  if (length < minNights) return { from: day };
  return { from, to: length > maxNights ? addDays(from, maxNights) : day };
}

/** A half-picked range (start only) becomes start + minimum length (at least 1 day). */
export function completeRange(range: DateRange, rules: RangeRules = {}): DateRange {
  if (!range.from || range.to) return range;
  return { from: range.from, to: addDays(range.from, Math.max(1, rules.minNights ?? 1)) };
}

/* ---------------------------------- Rooms --------------------------------- */
export interface RoomConfig {
  adults: number;
  children: number;
  childrenAges: number[];
}

export const MAX_ROOMS = 5;
export const MAX_ADULTS = 10;
export const MAX_CHILDREN = 6;
export const MAX_CHILD_AGE = 17;

/** URL form: "2-5.8_1" = room 1: 2 adults + children aged 5 and 8; room 2: 1 adult. */
export function encodeRooms(rooms: RoomConfig[]): string {
  return rooms
    .map((r) => (r.childrenAges.length ? `${r.adults}-${r.childrenAges.join(".")}` : `${r.adults}`))
    .join("_");
}

/** Parses encodeRooms() output coming from the URL; null when it is not valid. */
export function decodeRooms(s: string | null | undefined): RoomConfig[] | null {
  if (!s) return null;
  const parts = s.split("_");
  if (parts.length > MAX_ROOMS || !parts.every((p) => /^\d+(-\d+(\.\d+)*)?$/.test(p))) return null;

  const rooms = parts.map((part) => {
    const [adults, kids = ""] = part.split("-");
    const ages = kids ? kids.split(".").map(Number) : [];
    return { adults: Number(adults), children: ages.length, childrenAges: ages };
  });

  const valid = rooms.every(
    (r) =>
      Number.isInteger(r.adults) &&
      r.adults >= 1 &&
      r.adults <= MAX_ADULTS &&
      r.children <= MAX_CHILDREN &&
      r.childrenAges.every((a) => Number.isInteger(a) && a >= 0 && a <= MAX_CHILD_AGE)
  );
  return valid ? rooms : null;
}

/** One bookable choice: a room type with a board, priced for ALL requested rooms (supplier price, per night). */
export interface RoomOption {
  RoomId: number;
  Name: string;
  BoardingId: number;
  BoardingName: string;
  /** Supplier price of the whole stay (MyGo prices the stay, not one night) */
  Price: number;
  /** Price of the stay before the hotel's promotion (equal to Price when there is none) */
  BasePrice: number;
  NotRefundable: boolean;
  /** Minimum number of nights required by this rate, if any */
  MinStay: number | null;
  CancellationPolicy?: any[];
}

/**
 * Flattens MyGo's Price.Boarding[].Pax[].Rooms[] into room options.
 * MyGo sends one Pax group per requested room, each with its own price, and ids are sometimes strings ("453").
 * An option is offered only if the room type is bookable in every group; its price is the sum of the groups.
 * Same rule on the server: backend MyGoClient::searchHotel.
 */
export function toRoomOptions(match: any): RoomOption[] {
  return (match?.Price?.Boarding ?? []).flatMap((b: any) => {
    const groups: any[][] = (b.Pax ?? []).map((p: any) => (p.Rooms ?? []).filter((r: any) => !r.StopReservation));
    return (groups[0] ?? []).flatMap((r: any) => {
      const same = groups.map((g) => g.find((x: any) => Number(x.Id) === Number(r.Id)));
      if (same.some((x) => !x)) return [];
      return [{
        RoomId: Number(r.Id),
        Name: r.Name ?? "Chambre",
        BoardingId: Number(b.Id),
        BoardingName: b.Name ?? "",
        Price: same.reduce((sum, x) => sum + parseFloat(x.Price ?? "0"), 0),
        BasePrice: same.reduce((sum, x) => sum + parseFloat(x.BasePrice ?? x.Price ?? "0"), 0),
        NotRefundable: same.some((x) => x.NotRefundable === true),
        MinStay: Number(r.MinStay) > 0 ? Number(r.MinStay) : null,
        CancellationPolicy: r.CancellationPolicy,
      }];
    });
  });
}

/**
 * MyGo's FreeChild ([{ Order: 1, Age: 12 }, { Order: 2, Age: 4 }]) as one short French label,
 * in MyGo's own wording, e.g. "1er enfant -12 ans gratuit". Null when the hotel has no free child.
 */
export function freeChildLabel(freeChild: unknown): string | null {
  const list = (Array.isArray(freeChild) ? freeChild : [])
    .map((c: any) => ({ order: Number(c?.Order), age: Number(c?.Age) }))
    .filter((c) => c.order > 0 && c.age > 0)
    .sort((a, b) => a.order - b.order);
  if (!list.length) return null;
  if (list.every((c) => c.age === list[0].age)) {
    return list.length === 1
      ? `1er enfant -${list[0].age} ans gratuit`
      : `${list.length} enfants -${list[0].age} ans gratuits`;
  }
  const rank = (n: number) => (n === 1 ? "1er" : `${n}e`);
  return `${list.map((c, i) => `${rank(c.order)}${i === 0 ? " enfant" : ""} -${c.age} ans`).join(", ")} gratuits`;
}
