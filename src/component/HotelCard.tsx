import { useState } from "react";
import {
  Star, MapPin, Building2, CalendarX, ArrowRight, BadgePercent, Coffee, Ban, Moon, Baby,
  ThumbsUp, PartyPopper, Waves, Droplets, Users, Sunset, Sparkles, type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { encodeRooms, type RoomConfig } from "@/lib/booking";

export interface Hotel {
  id?: string;
  cityId?: number;
  name: string;
  location: string;
  image: string;
  /** Optional: only displayed when real data exists */
  rating?: number;
  reviews?: number;
  price: number | null;
  oldPrice?: number;
  stars: number;
  features?: string[];
  badge?: string;
  /** Cheapest offer of the last search (promotion, board, conditions) */
  deal?: HotelDeal;
  /** Nights of the searched stay: `price` is the total for them */
  nights?: number;
}

/** What MyGo tells about a hotel's offer for the searched dates. */
export interface HotelDeal {
  rate?: number;
  title?: string;
  /** e.g. "1er enfant -12 ans gratuit" (MyGo FreeChild) */
  freeChild?: string;
  /** MyGo ranks some hotels as recommended (Recommended > 0) */
  recommended?: boolean;
  /** Supplier price of the stay before the promotion */
  oldPrice?: number;
  board?: string;
  notRefundable?: boolean;
  minStay?: number;
}

export interface HotelSearchParams {
  checkIn: string;
  checkOut: string;
  /** Preferred: every room with children ages */
  rooms?: RoomConfig[];
  /** Fallback totals when rooms are not available */
  adults?: number;
  children?: number;
}

interface HotelCardProps {
  hotel: Hotel;
  /** Present only after a search: lets the card tell "unavailable" from "price on request" */
  searchParams?: HotelSearchParams;
}

const priceFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/* -------------------------------------------------------------------------- */
/*  Image with graceful fallback                                              */
/* -------------------------------------------------------------------------- */
function HotelImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-800 to-brand-600">
        <Building2 className="h-10 w-10 text-white/35" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Price                                                                     */
/* -------------------------------------------------------------------------- */
function PriceBlock({
  price,
  oldPrice,
  searched,
  nights = 1,
}: {
  price: number | null;
  oldPrice?: number;
  searched: boolean;
  nights?: number;
}) {
  if (price === 0) {
    return <p className="text-xs italic text-gray-400">Disponibilité non confirmée</p>;
  }

  if (price === null) {
    return searched ? (
      <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
        <CalendarX className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
        Indisponible à ces dates
      </p>
    ) : (
      <p className="text-xs italic text-gray-400">Prix sur demande</p>
    );
  }

  return (
    <div className="leading-tight">
      {oldPrice && oldPrice > price && (
        <span className="mr-1.5 text-xs text-gray-400 line-through">{priceFormat.format(oldPrice)}</span>
      )}
      <span className="text-[11px] text-gray-500">à partir de</span>
      <div className="flex items-baseline gap-1">
        <span className="text-xl font-extrabold text-brand-600">{priceFormat.format(price)}</span>
        <span className="text-xs text-gray-500">
          TND · {nights} nuit{nights > 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}
 
// MyGo hotel activities ("Facilities"), with an icon each
const FEATURE_ICONS: [RegExp, LucideIcon][] = [
  [/animation/i, PartyPopper],
  [/pieds dans l'eau|face de la mer|plage/i, Waves],
  [/toboggan|aqua|piscine/i, Droplets],
  [/couple|famille/i, Users],
  [/calme|luxe/i, Sunset],
];
const featureIcon = (title: string) => FEATURE_ICONS.find(([re]) => re.test(title))?.[1] ?? Sparkles;

/** Coloured ribbons on the photo, like MyGo: free child (green), promotion (red) */
function Ribbons({ hotel }: { hotel: Hotel }) {
  const { deal } = hotel;
  const ribbon = "flex w-fit items-center gap-1 rounded-r-md py-1 pl-2.5 pr-2 text-[11px] font-bold shadow";
  if (!deal) {
    return hotel.badge ? (
      <span className="absolute left-2.5 top-2.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-800 shadow-sm">
        {hotel.badge}
      </span>
    ) : null;
  }
  return (
    <>
      <div className="absolute left-0 top-2.5 flex flex-col gap-1">
        {deal.freeChild && (
          <span className={`${ribbon} bg-brand-600 text-white`}>
            <Baby className="h-3.5 w-3.5" aria-hidden="true" />
            {deal.freeChild}
          </span>
        )}
        {deal.rate && (
          <span className={`${ribbon} bg-gold-500 text-brand-950`}>
            <BadgePercent className="h-3.5 w-3.5" aria-hidden="true" />
            Hôtel en promo (-{Math.round(deal.rate)} %)
          </span>
        )}
      </div>
      {deal.recommended && (
        <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-brand-800 shadow-sm">
          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
          Recommandé
        </span>
      )}
    </>
  );
}

const chip = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium";

/** Promotion title + the conditions of the cheapest offer, as MyGo returns them */
function DealDetails({ deal }: { deal: HotelDeal }) {
  return (
    <div className="mt-2 space-y-1.5">
      {deal.title && (
        <p title={deal.title} className="flex items-start gap-1.5 text-xs font-medium leading-snug text-gold-700">
          <BadgePercent className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">{deal.title}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {deal.board && (
          <span className={`${chip} bg-brand-100 text-brand-800`}>
            <Coffee className="h-3 w-3" aria-hidden="true" />
            {deal.board}
          </span>
        )}
        {deal.minStay && deal.minStay > 1 && (
          <span className={`${chip} bg-gray-100 text-gray-700`}>
            <Moon className="h-3 w-3" aria-hidden="true" />
            Min. {deal.minStay} nuits
          </span>
        )}
        {deal.notRefundable && (
          <span className={`${chip} bg-red-50 text-red-700`}>
            <Ban className="h-3 w-3" aria-hidden="true" />
            Non remboursable
          </span>
        )}
      </div>
    </div>
  );
}

function CardInner({ hotel, searched }: { hotel: Hotel; searched: boolean }) {
  const stars = Math.max(0, Math.min(Math.round(hotel.stars || 0), 5));
  const unavailable = searched && !(hotel.price != null && hotel.price > 0);

  return (
    <>
      <div className="relative h-44 overflow-hidden bg-gray-100">
        <div className={`h-full w-full ${unavailable ? "grayscale-[60%]" : ""}`}>
          <HotelImage key={hotel.image} src={hotel.image} alt={hotel.name} />
        </div>

        <Ribbons hotel={hotel} />
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <h3
          title={hotel.name}
          className="line-clamp-1 text-[15px] font-semibold text-gray-900 transition-colors group-hover:text-brand-600"
        >
          {hotel.name}
        </h3>

        <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
          {stars > 0 && (
            <span className="flex shrink-0 items-center gap-0.5" role="img" aria-label={`${stars} étoiles`}>
              {Array.from({ length: stars }).map((_, i) => (
                <Star key={i} className="h-3 w-3 fill-gold-500 text-gold-500" aria-hidden="true" />
              ))}
            </span>
          )}
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{hotel.location}</span>
          </span>
        </div>

        {!!hotel.features?.length && (
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
            {hotel.features.slice(0, 3).map((f) => {
              const Icon = featureIcon(f);
              return (
                <li key={f} className="flex items-center gap-1">
                  <Icon className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  {f}
                </li>
              );
            })}
          </ul>
        )}

        {hotel.deal && <DealDetails deal={hotel.deal} />}

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <PriceBlock price={hotel.price} oldPrice={hotel.oldPrice} searched={searched} nights={hotel.nights} />
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white"
          >
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </>
  );
}

export default function HotelCard({ hotel, searchParams }: HotelCardProps) {
  const searched = !!searchParams;

  const baseClass =
    "group flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition-all duration-200 hover:border-brand-600/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

  if (hotel.id) {
    const params = new URLSearchParams({ name: hotel.name, image: hotel.image });

    if (searchParams) {
      params.set("checkIn", searchParams.checkIn);
      params.set("checkOut", searchParams.checkOut);

      if (searchParams.rooms?.length) {
        // Same format as the hotels page URL, so the detail page can rebuild every room
        params.set("guests", encodeRooms(searchParams.rooms));
        params.set("adults", String(searchParams.rooms.reduce((s, r) => s + r.adults, 0)));
        params.set("children", String(searchParams.rooms.reduce((s, r) => s + r.children, 0)));
      } else {
        if (searchParams.adults != null) params.set("adults", String(searchParams.adults));
        if (searchParams.children != null) params.set("children", String(searchParams.children));
      }
    }

    return (
      <Link to={`/hotels/${hotel.id}?${params.toString()}`} className={baseClass}>
        <CardInner hotel={hotel} searched={searched} />
      </Link>
    );
  }

  return (
    <div className={baseClass}>
      <CardInner hotel={hotel} searched={searched} />
    </div>
  );
}

/** Loading placeholder with the same proportions as the card */
export function HotelCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="h-36 animate-pulse bg-gray-200" />
      <div className="space-y-2.5 p-3.5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-gray-200" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" />
        <div className="flex items-end justify-between pt-3">
          <div className="h-8 w-24 animate-pulse rounded bg-gray-100" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-gray-100" />
        </div>
      </div>
    </div>
  );
}