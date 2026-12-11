import Terminal from "@/components/Terminal";
import { getMacro } from "@/lib/data";
export const revalidate = 3600; // re-fetch FRED at most once an hour
export default async function Page() {
  const data = await getMacro();
  return <Terminal data={data} />;
}
