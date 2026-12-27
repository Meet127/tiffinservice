import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  src?: string | null;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

export function FoodImage({ src, alt, fill, width = 800, height = 600, className, sizes, priority }: Props) {
  const validSrc = typeof src === "string" ? src.trim() : "";

  if (!validSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex items-center justify-center bg-zinc-100 text-zinc-400",
          fill ? "absolute inset-0 h-full w-full" : "h-full w-full",
          className
        )}
      >
        <UtensilsCrossed className="h-6 w-6 opacity-50" />
      </div>
    );
  }

  return (
    <Image
      src={validSrc}
      alt={alt}
      fill={fill}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
    />
  );
}
