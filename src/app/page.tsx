import { StorefrontHome } from "@/components/StorefrontHome";
import { isMaintenanceEnvActive } from "@/lib/storeSettingsStore";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <StorefrontHome forceMaintenance={isMaintenanceEnvActive()} />;
}
