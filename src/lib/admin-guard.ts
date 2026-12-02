import type { User } from "@prisma/client";
import { ApiError } from "@/lib/api";

export type AdminActor = Pick<User, "id" | "role">;
export type AdminTarget = Pick<User, "id" | "role">;

/**
 * Role hierarchy guard:
 * - SUPERADMIN can manage everyone.
 * - ADMIN can only manage MEMBER / AGEN / VIP.
 * - Nobody can perform destructive actions on themselves.
 */
export function assertCanManageUser(
  admin: AdminActor,
  target: AdminTarget,
  options: { allowSelf?: boolean; destructive?: boolean } = {}
) {
  if (!options.allowSelf && admin.id === target.id && options.destructive) {
    throw new ApiError(400, "SELF_ACTION", "Tindakan ini tidak dapat dilakukan pada akun sendiri.");
  }
  if (target.role === "SUPERADMIN" && admin.role !== "SUPERADMIN") {
    throw new ApiError(403, "FORBIDDEN", "Hanya Super Admin yang dapat mengelola Super Admin.");
  }
  if (target.role === "ADMIN" && admin.role !== "SUPERADMIN" && admin.id !== target.id) {
    throw new ApiError(403, "FORBIDDEN", "Hanya Super Admin yang dapat mengelola akun Admin.");
  }
}
