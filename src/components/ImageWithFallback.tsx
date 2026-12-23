/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";

interface ImageWithFallbackProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  categoryLabel?: string;
  containerClassName?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = (props) => (
  <ImageContent key={props.src || "missing"} {...props} />
);

const ImageContent: React.FC<ImageWithFallbackProps> = ({
  src,
  alt = "",
  className = "",
  fallbackTitle,
  categoryLabel,
  containerClassName = "",
  ...rest
}) => {
  const { t } = useI18n();
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const source = typeof src === "string" ? src : "";
  // The server answers ?w=640 with a small copy when it has one.
  const srcSet = /^\/uploads\/[a-f0-9-]{36}\.png$/.test(source)
    ? `${source}?w=640 640w, ${source} 1254w`
    : undefined;

  return (
    <div
      className={`relative overflow-hidden bg-[#ECE6DD] ${containerClassName}`}
    >
      {!hasError && src ? (
        <img
          loading="lazy"
          decoding="async"
          sizes="(min-width: 1024px) 25vw, 50vw"
          srcSet={srcSet}
          src={src}
          alt={t(alt)}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          onLoad={() => setIsLoaded(true)}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            isLoaded ? "opacity-100" : "opacity-0"
          } ${className}`}
          {...rest}
        />
      ) : null}

      {/* Styled editorial fallback or loading placeholder */}
      {(!isLoaded || hasError || !src) && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center p-6 text-center select-none ${
            hasError || !src
              ? "bg-gradient-to-b from-[#ECE6DD] to-[#E2DDD4]"
              : "bg-[#ECE6DD] animate-pulse"
          }`}
          aria-hidden="true"
        >
          {/* Subtle ticket silhouette icon */}
          <div className="w-12 h-8 rounded-sm border border-[#302722]/20 flex items-center justify-center relative mb-3 bg-[#F6F2EB]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ECE6DD] absolute -left-1" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#ECE6DD] absolute -right-1" />
            <span className="text-[11px] tracking-widest font-mono text-[#302722]/75 uppercase">
              CH
            </span>
          </div>

          {categoryLabel && (
            <span className="text-[11px] tracking-wider uppercase text-[#302722]/75 font-medium mb-1">
              {t(categoryLabel)}
            </span>
          )}

          <span className="font-serif text-sm text-[#302722]/80 line-clamp-1 italic px-2">
            {t(fallbackTitle || alt || "Cozi Home")}
          </span>
        </div>
      )}
    </div>
  );
};
