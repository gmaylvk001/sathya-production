import mongoose from "mongoose";

/**
 * Maps a Razorpay offer_id to one or more website categories.
 * Dates / payment rules stay on Razorpay — we only store category links.
 */
const RazorpayCategoryOfferSchema = new mongoose.Schema(
  {
    razorpay_offer_id: {
      type: String,
      trim: true,
      required: true,
      unique: true,
      index: true,
    },
    /** Legacy single category (kept in sync with categories[0]) */
    category: {
      type: String,
      trim: true,
      default: "",
    },
    /** Website categories this offer applies to */
    categories: {
      type: [String],
      default: [],
    },
    razorpay_title: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
    collection: "razorpay_category_offers",
    strict: true,
  }
);

RazorpayCategoryOfferSchema.pre("save", function (next) {
  let cats = Array.isArray(this.categories)
    ? this.categories.map((c) => String(c || "").trim()).filter(Boolean)
    : [];
  if (!cats.length && this.category) {
    cats = [String(this.category).trim()].filter(Boolean);
  }
  this.categories = Array.from(new Set(cats));
  this.category = this.categories[0] || "";
  next();
});

// Hot-reload safe: drop cached model so `categories[]` is always registered
if (mongoose.models.RazorpayCategoryOffer) {
  delete mongoose.models.RazorpayCategoryOffer;
}

export default mongoose.model("RazorpayCategoryOffer", RazorpayCategoryOfferSchema);
