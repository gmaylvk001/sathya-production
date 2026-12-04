"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import AddToWishlistButton from "@/components/ProductCard";
import ProductAddtoCart from "@/components/AddToCart";
import CompareButton from "@/components/CompareButton";
import PriceBlock from "@/components/product/PriceBlock";
import BestPriceStrip from "@/components/product/BestPriceStrip";
import ProductCardTrustBadge from "@/components/product/ProductCardTrustBadge";
import LowestPriceBadge from "@/components/product/LowestPriceBadge";
import { getBestPriceData } from "@/lib/offers/bestPriceUtils";
import { BankOffersModal } from "@/components/ProductOffersSection";
import { isMovementAllowed as checkMovementAllowed } from "@/lib/addCartConfig";
import AvailableInStoreNotice from "@/components/product/AvailableInStoreNotice";
import useUniletCollectionAvailability from "@/hooks/useUniletCollectionAvailability";

export default function ProductCard({
  product,
  variant = "default",
  onProductClick,
  className = "",
  checkMovement,
  compactMobile = true,
}) {
  const [currentImg, setCurrentImg] = useState(product?.imgSrc || "/uploads/products/placeholder.jpg");
  const [imgLoaded, setImgLoaded] = useState(false);
  const [retryFailed, setRetryFailed] = useState(false);
  const ownerItemCode =
    product?.item_code ||
    product?.product_item_code ||
    product?.rawProduct?.item_code ||
    "";
  const {
    active: uniletAvailabilityActive,
    hideUnavailable: uniletHideUnavailable,
    available: uniletDeliveryAvailable,
    loading: uniletAvailabilityLoading,
  } = useUniletCollectionAvailability(ownerItemCode);
  const showUniletAvailabilityLabel =
    uniletAvailabilityActive && !uniletAvailabilityLoading;
  const uniletNotAvailable =
    uniletAvailabilityActive && uniletDeliveryAvailable === false;
  const shouldHideUniletUnavailableCard =
    uniletHideUnavailable &&
    !uniletAvailabilityLoading &&
    uniletDeliveryAvailable === false;

  React.useEffect(() => {
    setCurrentImg(product?.imgSrc || "/uploads/products/placeholder.jpg");
    setRetryFailed(false);
    setImgLoaded(false);
  }, [product?.imgSrc]);

  const assetFallbackBase = (process.env.NEXT_PUBLIC_ASSET_FALLBACK_URL || "https://estore.bharathelectronics.in").replace(/\/+$/, "");

  const handleImageError = () => {
    setImgLoaded(true);
    if (!retryFailed && currentImg && currentImg.startsWith("/uploads/products/") && !currentImg.includes("placeholder")) {
      const filename = currentImg.replace("/uploads/products/", "");
      setRetryFailed(true);
      setCurrentImg(`${assetFallbackBase}/uploads/products/${filename}`);
    } else {
      setRetryFailed(true);
      setCurrentImg("/uploads/products/placeholder.jpg");
    }
  };
  // Synchronize stock logic with Product Detail Page (checkMovementAllowed from addCartConfig)
  const isHomePage = usePathname() === "/";
  const applyMovementCheck = checkMovement ?? true;

  if (!product) return null;

  // Do not display gift products
  const productType = String(
    product?.product_type || product?.rawProduct?.product_type || ""
  ).trim().toLowerCase();
  if (productType === "gift") return null;

  // Assumes product has been mapped through lib/normalizeProduct
  const {
    _id,
    slug,
    name,
    currentPrice,
    originalPrice,
    hasDiscount,
    discountPercent,
    brandName,
    inStock,
    quantity,
    ratingValue,
    reviewCount,
    imgSrc,
    movement,
    special_price,
  } = product;

  const rawQty = product?.quantity ?? product?.stock ?? (typeof quantity === "number" ? quantity : undefined);
  const rawStatus = String(product?.stock_status || (inStock ? "In Stock" : "")).trim();
  const hasExplicitQty = rawQty !== undefined && rawQty !== null;
  // Safe Fallback: If quantity was omitted from projection but product is flagged In Stock, treat as 10 units so it's not falsely marked Out of Stock.
  const qty = hasExplicitQty
    ? Number(rawQty)
    : (inStock || rawStatus === "In Stock" || rawStatus === "instock" ? 10 : 0);
  const isOutOfStock = qty <= 0 || rawStatus === "Out of Stock" || rawStatus === "outofstock";
  const isInStock = !isOutOfStock && qty > 0;

  const productUrl = `/product/${slug}`;

  // Detect LSP for special card border
  const rawLsp = product?.lsp ?? product?.rawProduct?.lsp;
  const lspNum = Number(rawLsp);
  const hasLsp = Boolean((lspNum && !isNaN(lspNum) && lspNum > 0) || product?.hasLspPrice);

  const [isOffersModalOpen, setIsOffersModalOpen] = useState(false);
  const bestPriceData = React.useMemo(() => getBestPriceData(product), [product]);

  const handleClick = () => {
    if (onProductClick) {
      onProductClick(product);
    }
  };

  if (shouldHideUniletUnavailableCard) return null;

  const variantMap = {
    default: {
      imageContainer: "h-[150px] sm:h-[170px] p-3",
      contentArea: "p-3 sm:p-4",
      title: "text-xs sm:text-sm h-[2.4rem]",
      price: "text-sm sm:text-base",
    },
    compact: {
      imageContainer: "h-[120px] sm:h-[140px] p-2",
      contentArea: "p-2 sm:p-3",
      title: "text-[10px] sm:text-xs h-[2rem]",
      price: "text-xs sm:text-sm",
    },
    wide: {
      imageContainer: "h-[180px] sm:h-[220px] p-4",
      contentArea: "p-4 sm:p-5",
      title: "text-sm sm:text-base h-[3rem]",
      price: "text-base sm:text-lg",
    },
  };
  const variantClasses = variantMap[variant] || variantMap.default;

  return (
    <div
      className={`group relative bg-white rounded-[16px] border hover:-translate-y-1 transition-all duration-300 flex flex-col h-full overflow-hidden w-full min-w-0 select-none ${hasLsp
          ? "lsp-card shadow-sm hover:shadow-xl"
          : "border-red-200/90 hover:border-[#d72828] shadow-2xs hover:shadow-xl"
        } ${className}`}
    >
      {/* Top-left Lowest Price Badge (conditional on product.lsp > 0) */}
      <LowestPriceBadge product={product} variant="card" />

      {/* Top Image Container */}
      <div
        className={`relative w-full bg-[#f9fafb] flex items-center justify-center overflow-hidden ${compactMobile
            ? "h-[120px] sm:h-[170px] p-2 sm:p-3"
            : variantClasses.imageContainer
          }`}
      >

        {/* Top-right Wishlist + Compare buttons */}
        <div
          className={`absolute z-10 flex flex-col ${compactMobile
              ? "top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 gap-1 sm:gap-1.5"
              : "top-2.5 right-2.5 gap-1.5"
            }`}
        >
          <AddToWishlistButton
            productId={_id}
            iconSize={compactMobile ? 12 : 14}
            className={`${compactMobile ? "w-6 h-6 sm:w-7 sm:h-7" : "w-7 h-7"
              } rounded-full bg-white/90 backdrop-blur-md shadow-xs border border-gray-100 flex items-center justify-center hover:bg-white hover:scale-110 active:scale-95 transition-all text-gray-600 hover:text-rose-600`}
          />
          <CompareButton
            product={product}
            variant="icon"
            className={`${compactMobile ? "w-6 h-6 sm:w-7 sm:h-7" : "w-7 h-7"
              } rounded-full bg-white/90 backdrop-blur-md shadow-xs border flex items-center justify-center transition-all active:scale-95`}
          />
        </div>

        <Link
          href={productUrl}
          onClick={handleClick}
          className="relative w-full h-full flex items-center justify-center"
        >
          {!imgLoaded && (
            <div className="absolute inset-0 bg-gray-100/60 animate-pulse rounded-lg" />
          )}
          <Image
            src={currentImg}
            alt={name || "Product Image"}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className={`object-contain p-2 group-hover:scale-105 transition-transform duration-300 ease-out ${imgLoaded ? "opacity-100" : "opacity-0"
              }`}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={handleImageError}
            unoptimized={retryFailed}
          />
        </Link>
      </div>

      {/* Content Area */}
      <div
        className={`flex flex-col flex-1 bg-white ${compactMobile ? "p-2 sm:p-4" : variantClasses.contentArea
          }`}
      >
        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider truncate mb-1 block">
          {brandName}
        </span>

        <Link href={productUrl} onClick={handleClick} className="block mb-1 sm:mb-1.5">
          <h4
            title={name}
            className={`font-semibold text-gray-900 group-hover:text-[#d72828] transition-colors leading-snug line-clamp-3 sm:line-clamp-2 ${compactMobile
                ? "text-[12px] sm:text-sm min-h-[3.15rem] sm:min-h-0 sm:h-[2.4rem]"
                : variantClasses.title
              }`}
          >
            {name}
          </h4>
        </Link>

        <PriceBlock
          price={currentPrice}
          mrp={originalPrice}
          priceClass={compactMobile ? "text-[13px] sm:text-base" : variantClasses.price}
        />

        {/* Stock Row — Karnataka Unilet availability on the right when flag On */}
        <div className="flex items-center justify-between gap-1 mt-0.5 mb-1.5">
          <div className="flex items-center gap-1 min-w-0">
            {isInStock ? (
              <>
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                <span className="text-[10px] sm:text-xs font-medium text-emerald-600">
                  In Stock
                </span>
              </>
            ) : (
              <>
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0" />
                <span className="text-[10px] sm:text-xs font-medium text-rose-600">
                  Out of Stock
                </span>
              </>
            )}
          </div>
          {showUniletAvailabilityLabel ? (
            <span
              className={`text-[9px] sm:text-[10px] font-semibold whitespace-nowrap flex-shrink-0 ${
                uniletDeliveryAvailable ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {uniletDeliveryAvailable ? "Delivery Available" : "Not Available"}
            </span>
          ) : null}
        </div>

        <div
          className={`mt-auto ${compactMobile ? "pt-1.5 sm:pt-2 gap-1.5 sm:gap-2" : "pt-2 gap-2"
            } border-t border-gray-100 flex flex-col`}
        >
          {isOutOfStock ? (
            <AvailableInStoreNotice variant="card" />
          ) : (
            <ProductAddtoCart
              productId={_id}
              stockQuantity={qty}
              special_price={special_price}
              className={
                compactMobile
                  ? "w-full text-xs font-bold !py-0 !mr-0 h-[32px] sm:h-auto min-h-[32px] rounded-xl transition-all shadow-2xs flex items-center justify-center whitespace-nowrap"
                  : "w-full text-xs font-bold py-1.5 rounded-xl transition-all shadow-2xs"
              }
              movement={movement}
              productName={name}
              productSlug={slug}
              checkMovement={true}
              disabled={uniletNotAvailable}
            />
          )}

          {bestPriceData && !uniletAvailabilityActive ? (
            <BestPriceStrip
              effectivePrice={bestPriceData.bestPrice}
              onOffersClick={() => setIsOffersModalOpen(true)}
              compact={compactMobile}
            />
          ) : null}
        </div>
      </div>

      {isOffersModalOpen && bestPriceData && (
        <BankOffersModal
          basePrice={bestPriceData.basePrice}
          bankOffers={bestPriceData.bankOffers}
          bankEffectivePrice={bestPriceData.bestPrice}
          onClose={() => setIsOffersModalOpen(false)}
        />
      )}
    </div>
  );
}
