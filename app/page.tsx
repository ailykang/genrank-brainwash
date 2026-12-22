import { Start } from "./start";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ r?: string | string[]; watch?: string }>;
}) {
  const { r, watch } = await searchParams;
  return <Start skipIntro={watch === "1"} shared={Array.isArray(r) ? "" : r} />;
}
