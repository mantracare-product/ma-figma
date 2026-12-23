import { migrateOverviewInsurance } from "./clientInsuranceStore";
import { getStoredClients } from "./clientsStore";
import { ensureRcmSampleServices } from "./servicesStore";
import { upgradeClaimForm } from "./claimFormMigration";

/**
 * One-time setup for the RCM flow, run at app start. Safe to run on every load:
 * the insurance move is guarded by a flag, and sample services are added only when missing.
 * Nothing is deleted.
 */
export function runRcmBootstrap(): void {
  try {
    migrateOverviewInsurance(getStoredClients() as unknown as Array<Record<string, any>>);
    ensureRcmSampleServices();
    upgradeClaimForm();
  } catch (e) {
    console.warn("[rcm] bootstrap skipped:", e);
  }
}
