import { StorefrontHome } from "@/components/StorefrontHome";
import { isMaintenanceEnvActive } from "@/lib/storeSettingsStore";

export default function HomePage() {
  return <StorefrontHome forceMaintenance={isMaintenanceEnvActive()} />;
}
