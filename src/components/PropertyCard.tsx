"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Property } from "@prisma/client";
import { formatCurrency } from "@/lib/utils";
import { Ban, Bed, Bath, Maximize, MapPin, Camera } from "lucide-react";

const FALLBACK_PROPERTY_IMAGE =
  "https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=80&w=800&auto=format&fit=crop";

export function PropertyCard({ property }: { property: Property }) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const imageCount = property.images?.length || 0;
  const hasImages = imageCount > 0;
  const isUnavailable = property.isAvailable === false;
  const statusLabel = (property.availabilityStatus || "No Disponible").toUpperCase();

  const fullFormattedPrice = formatCurrency(property.currency, property.price);
  const displayImageSrc =
    imgError || !hasImages ? FALLBACK_PROPERTY_IMAGE : property.images[0];

  const areaValue =
    property.builtArea && property.builtArea > 0
      ? property.builtArea
      : property.landArea && property.landArea > 0
        ? property.landArea
        : null;

  return (
    <Link
      href={`/propiedades/${property.id}`}
      className="block h-full group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-2xl"
    >
      <article
        className={`flex flex-row h-full min-h-[126px] sm:min-h-[136px] rounded-2xl overflow-hidden bg-card border transition-all duration-300 ease-out ${
          isUnavailable
            ? "border-dashed border-rose-300 dark:border-rose-900/50 opacity-70 hover:opacity-90 bg-muted/40"
            : "border-border shadow-2xs hover:shadow-md hover:border-primary/35 hover:-translate-y-0.5 active:scale-[0.99]"
        }`}
      >
        {/* Sección de Imagen con shimmer skeleton */}
        <div className="relative w-[124px] sm:w-[152px] xl:w-[172px] shrink-0 bg-muted overflow-hidden">
          {!imgLoaded && (
            <div className="absolute inset-0 bg-muted animate-pulse z-0" />
          )}

          <Image
            src={displayImageSrc}
            alt={property.title}
            fill
            unoptimized
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              setImgError(true);
              setImgLoaded(true);
            }}
            className={`object-cover transition-all duration-500 ease-out group-hover:scale-105 ${
              imgLoaded ? "opacity-100" : "opacity-0"
            } ${isUnavailable ? "grayscale-[60%] contrast-75 brightness-90" : ""}`}
          />

          {/* Overlay translúcido oscuro si NO está disponible */}
          {isUnavailable ? (
            <div className="absolute inset-0 bg-black/65 backdrop-blur-[1px] flex flex-col items-center justify-center p-2 text-center z-10">
              <span className="px-2 py-1 text-[9px] sm:text-[10px] font-black tracking-widest text-white bg-rose-950/90 border border-rose-500/60 rounded-md shadow-lg uppercase flex items-center gap-1">
                <Ban className="w-3 h-3 text-rose-400 shrink-0" />
                <span>{statusLabel}</span>
              </span>
            </div>
          ) : (
            <>
              {/* Sello de agua NYS oficial */}
              <div className="absolute top-2 left-2 bg-background/90 dark:bg-background/85 backdrop-blur-xs px-1.5 py-0.5 rounded-md shadow-xs z-10 flex items-center justify-center">
                <div className="relative h-3 w-5">
                  <Image
                    src="/logo-nys.png"
                    alt="NyS"
                    fill
                    className="object-contain"
                  />
                </div>
              </div>

              {/* Contador discreto de fotos si tiene varias */}
              {imageCount > 1 && (
                <div className="absolute bottom-2 right-2 bg-black/65 backdrop-blur-xs text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md z-10 inline-flex items-center gap-1">
                  <Camera className="w-2.5 h-2.5" />
                  <span>{imageCount}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sección de Contenido */}
        <div className="flex-1 p-3 sm:p-3.5 flex flex-col justify-between min-w-0 gap-1.5">
          {/* Fila superior: Operación + Precio destacado */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                property.operation === "Venta"
                  ? "bg-primary/12 text-primary border border-primary/20"
                  : "bg-sky-500/12 text-sky-600 dark:text-sky-400 border border-sky-500/20"
              }`}
            >
              {property.operation}
            </span>

            <span className="text-sm sm:text-[15px] font-black text-foreground tracking-tight truncate">
              {fullFormattedPrice}
            </span>
          </div>

          {/* Título + Ubicación */}
          <div className="min-w-0">
            <h3 className="text-foreground text-[13px] sm:text-sm font-bold leading-snug line-clamp-2 group-hover:text-primary transition-colors uppercase">
              {(property.title || `${property.propertyType} en ${property.sector}`).toLocaleUpperCase("es-CL")}
            </h3>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0 text-primary/70" />
              <span className="truncate">
                {[property.sector, property.city].filter(Boolean).join(", ")}
              </span>
            </p>
          </div>

          {/* Características compactas con íconos (limpio en celular y escritorio) */}
          <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground font-medium pt-1 border-t border-border/50">
            {property.beds > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Bed className="w-3 h-3 text-primary/75" />
                <span>{property.beds}</span>
              </span>
            )}
            {property.baths > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Bath className="w-3 h-3 text-primary/75" />
                <span>{property.baths}</span>
              </span>
            )}
            {areaValue && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Maximize className="w-3 h-3 text-primary/75" />
                <span>{areaValue} m²</span>
              </span>
            )}
            {!property.beds && !property.baths && !areaValue && (
              <span className="truncate">{property.propertyType}</span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
