import mongoose from "mongoose";

const CircleImageItemSchema = new mongoose.Schema(
  {
    categoryId: { type: String, default: "" },
    image: { type: String, default: "" },
    imageName: { type: String, default: "" },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    badgeText: { type: String, default: "" },
    badgeColor: { type: String, default: "red" },
    bgColor: { type: String, default: "" },
    slug: { type: String, default: "" },
    url: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

/**
 * Combined Category Cards Carousel & Super Categories Matrix for Home Page.
 */
const HomeCircleImageCarouselSchema = new mongoose.Schema(
  {
    pageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "HomePage",
      required: true,
    },
    instanceId: { type: String, required: true, unique: true },
    /** Displayed at top center on storefront */
    name: { type: String, default: "" },
    kicker: { type: String, default: "" },
    cardShape: { type: String, default: "rounded-card" },
    cardBgColor: { type: String, default: "#f3f4f6" },
    shape: { type: String, default: "rounded-rect" },
    bgColor: { type: String, default: "#ffffff" },
    items: { type: [CircleImageItemSchema], default: [] },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true, collection: "home_circle_image_carousels" }
);

HomeCircleImageCarouselSchema.index({ pageId: 1 });

if (mongoose.models.HomeCircleImageCarousel) {
  delete mongoose.models.HomeCircleImageCarousel;
}

export default mongoose.model(
  "HomeCircleImageCarousel",
  HomeCircleImageCarouselSchema
);
