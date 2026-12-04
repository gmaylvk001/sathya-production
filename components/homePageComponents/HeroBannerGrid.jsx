"use client";

import Link from "next/link";

function isExternalHref(href) {
  return /^https?:\/\//i.test(String(href || "").trim());
}

function normalizeHref(raw) {
  const link = String(raw || "").trim();
  if (!link) return "";
  if (isExternalHref(link) || link.startsWith("/")) return link;
  return `/category/${link.replace(/^\/+/, "")}`;
}

function SlotLink({ href, className = "", ariaLabel, children }) {
  const url = normalizeHref(href);
  if (!url) {
    return <div className={className}>{children}</div>;
  }
  if (isExternalHref(url)) {
    return (
      <a href={url} aria-label={ariaLabel} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={url} aria-label={ariaLabel} className={className}>
      {children}
    </Link>
  );
}

function BannerPicture({ desktopImage, mobileImage, alt = "Hero banner", priority = false }) {
  const desktopSrc = desktopImage || mobileImage;
  if (!desktopSrc) return null;
  const imgPositionClass = mobileImage ? "object-center" : "object-left md:object-center";

  return (
    <picture className="block w-full h-full">
      {mobileImage && <source media="(max-width: 767px)" srcSet={mobileImage} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={desktopSrc}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
<<<<<<< Updated upstream
        fetchPriority={priority ? "high" : "low"}
        decoding="async"
=======
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
>>>>>>> Stashed changes
        className={`w-full h-full object-cover ${imgPositionClass} transition-transform duration-300 group-hover:scale-[1.02]`}
        draggable={false}
      />
    </picture>
  );
}

function getAlignmentClasses(align) {
  if (align === "center-left") {
    return {
      container: "items-center justify-start text-left",
      gradient: "bg-gradient-to-r from-black/75 via-black/40 to-transparent",
    };
  }
  if (align === "bottom-center") {
    return {
      container: "items-end justify-center text-center",
      gradient: "bg-gradient-to-t from-black/80 via-black/40 to-transparent",
    };
  }
  return {
    container: "items-end justify-start text-left",
    gradient: "bg-gradient-to-tr from-black/80 via-black/40 to-transparent",
  };
}

const SLOT_VARIANTS = {
  large: {
    containerPad: "p-4 sm:p-6 lg:p-8",
    innerWidth: "w-full max-w-xl",
    heading:
      "text-lg sm:text-2xl lg:text-[28px] font-bold leading-tight tracking-tight drop-shadow-sm break-words line-clamp-2",
    description:
      "mt-1.5 sm:mt-2 text-xs sm:text-sm opacity-95 leading-relaxed line-clamp-2 drop-shadow-sm break-words",
    buttonWrap: "mt-3 sm:mt-4",
    buttonBase:
      "inline-flex items-center gap-1.5 rounded-lg bg-[#ED1C24] px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm",
  },
  small: {
    containerPad: "p-3.5 sm:p-4",
    innerWidth: "w-full max-w-md",
    heading:
      "text-sm sm:text-base xl:text-lg font-bold leading-tight tracking-tight drop-shadow-sm break-words line-clamp-2",
    description:
      "mt-1 text-xs sm:text-[13px] opacity-90 leading-snug line-clamp-2 drop-shadow-sm break-words",
    buttonWrap: "mt-2 sm:mt-2.5",
    buttonBase:
      "inline-flex items-center gap-1.5 rounded-md bg-[#ED1C24] px-3 py-1.5 text-xs font-semibold text-white shadow-sm",
  },
};

function HeroBannerSlot({
  banner,
  size = "small",
  wrapperClass = "",
  fallbackAlt = "Hero banner",
  priority = false,
}) {
  const styles = SLOT_VARIANTS[size] || SLOT_VARIANTS.small;
  const heading = String(banner?.heading || "").trim();
  const description = String(banner?.description || "").trim();
  const buttonText = String(banner?.buttonText || "").trim();
  const hasOverlayContent = Boolean(heading || description || buttonText);
  const bannerHref = normalizeHref(banner?.url);
  const buttonHref = normalizeHref(banner?.buttonUrl) || bannerHref;
  const alignStyles = getAlignmentClasses(banner?.overlayAlign);
  const textColor = banner?.textColor || "#ffffff";
  const showGradient = banner?.showGradientOverlay !== false;
  const HeadingTag = size === "large" ? "h2" : "h3";

  return (
    <div
      className={`group relative min-w-0 w-full overflow-hidden rounded-xl bg-gray-100 shadow-sm ${wrapperClass}`}
    >
      <BannerPicture
        desktopImage={banner?.desktopImage}
        mobileImage={banner?.mobileImage}
        alt={heading || fallbackAlt}
        priority={priority}
      />

      {/* Background click layer (sibling to CTA so nested <a> never occurs) */}
      {bannerHref && (
        <SlotLink
          href={bannerHref}
          ariaLabel={heading || fallbackAlt}
          className="absolute inset-0 z-[1]"
        />
      )}

      {/* Render overlay box strictly when heading, description, or button exists */}
      {hasOverlayContent && (
        <div
          className={`absolute inset-0 z-[2] pointer-events-none flex ${alignStyles.container} ${styles.containerPad} ${showGradient ? alignStyles.gradient : ""
            }`}
        >
          <div
            className={`${styles.innerWidth} ${banner?.overlayAlign === "bottom-center" ? "mx-auto" : ""
              }`}
            style={{ color: textColor }}
          >
            {heading && <HeadingTag className={styles.heading}>{heading}</HeadingTag>}
            {description && <p className={styles.description}>{description}</p>}
            {buttonText && (
              <div className={styles.buttonWrap}>
                {buttonHref ? (
                  <SlotLink
                    href={buttonHref}
                    className={`pointer-events-auto hover:bg-[#C4161D] transition-colors ${styles.buttonBase}`}
                  >
                    {buttonText}
                  </SlotLink>
                ) : (
                  <span className={styles.buttonBase}>{buttonText}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Storefront: 3-banner Hero Grid matching existing Top Banner container space.
 * Supports `variant: "big-left" | "big-right"` and `embedded` carousel mode.
 */
export default function HeroBannerGrid({ config, embedded = false }) {
  const variant = config?.variant === "big-right" ? "big-right" : "big-left";
  const large = config?.largeBanner || {};
  const small1 = config?.smallBanner1 || {};
  const small2 = config?.smallBanner2 || {};

  const largeHasImg = Boolean(large.desktopImage || large.mobileImage);
  const small1HasImg = Boolean(small1.desktopImage || small1.mobileImage);
  const small2HasImg = Boolean(small2.desktopImage || small2.mobileImage);

  if (!largeHasImg || !small1HasImg || !small2HasImg) {
    return null;
  }

  const isBigRight = variant === "big-right";

  const gridTemplateClass = isBigRight
    ? "lg:grid-cols-[1fr_1.95fr]"
    : "lg:grid-cols-[1.95fr_1fr]";

  const largePosClass = isBigRight
    ? "order-1 sm:col-span-2 lg:order-none lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-2"
    : "order-1 sm:col-span-2 lg:order-none lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:row-span-2";

  const small1PosClass = isBigRight
    ? "order-2 lg:order-none lg:col-start-1 lg:row-start-1"
    : "order-2 lg:order-none lg:col-start-2 lg:row-start-1";

  const small2PosClass = isBigRight
    ? "order-3 lg:order-none lg:col-start-1 lg:row-start-2"
    : "order-3 lg:order-none lg:col-start-2 lg:row-start-2";

  const containerClass = embedded
    ? "w-full h-full bg-white"
    : "site-container bg-white mb-5 sm:mb-6";

  const gridHeightClass = embedded
    ? "lg:h-full"
    : "lg:h-[370px] xl:h-[410px] 2xl:h-[420px]";

  const smallBaseClass = "aspect-[16/9] sm:aspect-[16/10] lg:aspect-auto lg:h-full";

  return (
    <div className={containerClass}>
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${gridTemplateClass} lg:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-3 lg:gap-4 w-full ${gridHeightClass}`}
      >
        {/* Large Hero Banner Slot */}
        <HeroBannerSlot
          banner={large}
          size="large"
          priority
          fallbackAlt="Featured promotion"
          wrapperClass={`aspect-[16/10] sm:aspect-[21/10] lg:aspect-auto lg:h-full ${largePosClass}`}
        />

        {/* Small Banner 1 (Top Small) */}
        <HeroBannerSlot
          banner={small1}
          size="small"
          fallbackAlt="Secondary offer 1"
          wrapperClass={`${smallBaseClass} ${small1PosClass}`}
        />

        {/* Small Banner 2 (Bottom Small) */}
        <HeroBannerSlot
          banner={small2}
          size="small"
          fallbackAlt="Secondary offer 2"
          wrapperClass={`${smallBaseClass} ${small2PosClass}`}
        />
      </div>
    </div>
  );
}
