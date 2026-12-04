import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import CategoryCircleImageCarousel from "@/models/categoryCircleImageCarousel";
import CategoryPage from "@/models/categoryPage";
import { saveCircleImageCarouselImage } from "@/lib/circleImageCarouselUpload";
import { enrichCategoryCardItems } from "@/lib/enrichCategoryCards";

/**
 * GET /api/category-circle-image-carousel?instanceId= | ?configId= | ?startingPriceFor=
 */
export async function GET(req) {
  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const startingPriceFor = searchParams.get("startingPriceFor");
    if (startingPriceFor) {
      const [enriched] = await enrichCategoryCardItems([{ categoryId: startingPriceFor }]);
      return NextResponse.json(
        {
          success: true,
          startingPrice: enriched?.startingPrice ?? null,
          childCategoriesText: enriched?.childCategoriesText || "",
        },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }
    const enrichCategoryIds = searchParams.get("enrichCategoryIds");
    if (enrichCategoryIds) {
      const ids = enrichCategoryIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const enriched = await enrichCategoryCardItems(
        ids.map((categoryId) => ({ categoryId }))
      );
      const byCategoryId = {};
      for (const it of enriched) {
        if (it?.categoryId) {
          byCategoryId[it.categoryId] = {
            startingPrice: it.startingPrice ?? null,
            childCategoriesText: it.childCategoriesText || "",
          };
        }
      }
      return NextResponse.json(
        { success: true, byCategoryId },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }
    const instanceId = searchParams.get("instanceId");
    const configId = searchParams.get("configId");
    const activeOnly = searchParams.get("activeOnly") === "1";

    let doc = null;
    if (configId) {
      doc = await CategoryCircleImageCarousel.findById(configId).lean();
    } else if (instanceId) {
      doc = await CategoryCircleImageCarousel.findOne({ instanceId }).lean();
    } else {
      return NextResponse.json(
        { success: false, message: "instanceId or configId required" },
        { status: 400 }
      );
    }

    if (!doc) {
      return NextResponse.json({ success: true, data: null, items: [] });
    }

    let items = [...(doc.items || [])].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0)
    );
    if (activeOnly) {
      if (doc.status !== "active") {
        return NextResponse.json({ success: true, data: doc, items: [] });
      }
      items = items.filter((i) => i.isActive !== false);
    }

    return NextResponse.json({ success: true, data: doc, items });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/category-circle-image-carousel
 * multipart: instanceId, pageId, name, status, itemsMeta JSON + image_0, image_1...
 */
export async function POST(req) {
  try {
    await dbConnect();
    const formData = await req.formData();
    const instanceId = formData.get("instanceId");
    const pageId = formData.get("pageId");
    const name = String(formData.get("name") || "").trim();
    const kicker = String(formData.get("kicker") || "").trim();
    const cardShape = String(formData.get("cardShape") || "rounded-card").trim();
    const cardBgColor = String(formData.get("cardBgColor") || "#f3f4f6").trim();
    const shape = String(formData.get("shape") || "rounded-rect").trim();
    const bgColor = String(formData.get("bgColor") || "#ffffff").trim();
    const status = formData.get("status") || "active";

    if (!instanceId || !pageId) {
      return NextResponse.json(
        { success: false, message: "instanceId and pageId required" },
        { status: 400 }
      );
    }

    const page = await CategoryPage.findById(pageId);
    if (!page) {
      return NextResponse.json(
        { success: false, message: "Page not found" },
        { status: 404 }
      );
    }

    const metaRaw = formData.get("itemsMeta");
    const meta = metaRaw ? JSON.parse(String(metaRaw)) : [];
    const items = [];

    for (let i = 0; i < meta.length; i++) {
      const item = meta[i] || {};
      let image = item.image || "";
      const file = formData.get(`image_${i}`);
      if (file && typeof file === "object" && file.size > 0) {
        const saved = await saveCircleImageCarouselImage(file);
        image = saved.path;
      }
      if (!image) continue;
      const slugVal = String(item.slug || item.url || "").trim();
      const titleVal = String(item.title || item.imageName || "").trim();
      items.push({
        categoryId: String(item.categoryId || "").trim(),
        image,
        imageName: titleVal,
        title: titleVal,
        subtitle: String(item.subtitle || "").trim(),
        badgeText: String(item.badgeText || "").trim(),
        badgeColor: String(item.badgeColor || "red").trim(),
        bgColor: String(item.bgColor || "").trim(),
        slug: slugVal,
        url: slugVal,
        isActive: item.isActive !== false,
        order: typeof item.order === "number" ? item.order : i,
      });
    }

    let doc = await CategoryCircleImageCarousel.findOne({ instanceId });
    const payload = {
      name,
      kicker,
      cardShape,
      cardBgColor,
      shape,
      bgColor,
      status,
      items,
      categoryId: page.categoryId,
      pageId: page._id,
    };

    if (doc) {
      await CategoryCircleImageCarousel.updateOne({ instanceId }, { $set: payload });
    } else {
      await CategoryCircleImageCarousel.create({
        instanceId,
        ...payload,
      });
    }

    doc = await CategoryCircleImageCarousel.findOne({ instanceId }).lean();

    const comp = page.components.find((c) => c.instanceId === instanceId);
    if (comp) {
      comp.configId = doc._id;
      comp.title = name;
      await page.save();
    }

    return NextResponse.json({ success: true, data: doc });
  } catch (err) {
    console.error("POST category-circle-image-carousel", err);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/category-circle-image-carousel?instanceId=
 */
export async function DELETE(req) {
  try {
    await dbConnect();
    const instanceId = new URL(req.url).searchParams.get("instanceId");
    if (!instanceId) {
      return NextResponse.json(
        { success: false, message: "instanceId required" },
        { status: 400 }
      );
    }

    const doc = await CategoryCircleImageCarousel.findOneAndDelete({ instanceId });
    const pageId = doc?.pageId;
    if (pageId) {
      const page = await CategoryPage.findById(pageId);
      if (page) {
        page.components = page.components.filter(
          (c) => c.instanceId !== instanceId
        );
        page.components
          .sort((a, b) => a.order - b.order)
          .forEach((c, i) => {
            c.order = i;
          });
        await page.save();
      }
    } else {
      await CategoryPage.updateOne(
        { "components.instanceId": instanceId },
        { $pull: { components: { instanceId } } }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}
