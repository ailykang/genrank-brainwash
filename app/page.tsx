import { Start } from "./start";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ r?: string | string[] }>;
}) {
  const { r } = await searchParams;
  return <Start shared={Array.isArray(r) ? "" : r} />;
}
