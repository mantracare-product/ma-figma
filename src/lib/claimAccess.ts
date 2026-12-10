import { useAuth } from "../app/context/AuthContext";

/**
 * Who can do what with claims. Prototype rule set by role name:
 *  - everyone can create and raise claims
 *  - spending credits (one-click steps): admins, managers and agents
 *  - exporting forms: everyone except reception
 *  - topping up credits and switching steps on or off: admins and managers
 */
const ADMINS = ["SystemAdmin", "Admin", "Manager"];

export function claimAccessFor(role?: string) {
  const r = role || "";
  const admin = ADMINS.includes(r);
  return {
    canRaise: true,
    canSpendCredits: admin || r === "Agent",
    canExport: r !== "Reception",
    canManageCredits: admin,
  };
}

export function useClaimAccess() {
  const { role } = useAuth();
  return claimAccessFor(role);
}
