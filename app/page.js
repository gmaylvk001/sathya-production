import FestivalEffects from "@/components/festival-effects/FestivalEffects";
import IndexComponent from "../components/index";
import dbConnect from "@/lib/db";
import { resolveHomePageComponents } from "@/lib/homePageComponents/resolvePageComponents";

export const revalidate = 60;

export default async function Home() {
  let initialHomeData = null;
  try {
    await dbConnect();
    const res = await resolveHomePageComponents("tamilnadu");
    initialHomeData = JSON.parse(
      JSON.stringify({
        success: Boolean(res?.success),
        hasDesign: Boolean(res?.hasDesign),
        components: res?.components || [],
        region: "tamilnadu",
      })
    );
  } catch {
    initialHomeData = null;
  }

  return (
    <div className="relative">
      <FestivalEffects />
      <IndexComponent initialHomeData={initialHomeData} />
    </div>
  );
}
