import "server-only";
import { Types } from "mongoose";
import { db } from "@/server/db";
import { Order } from "@/server/models";

/**
 * New-orders badge in the admin menu: paid orders still CONFIRMED that THIS staff member has not opened yet.
 * Each person has their own count; opening an order lowers only theirs.
 */
export const NEW_ORDER_STATUS = "CONFIRMED";

export async function countNewOrders(staffId: string): Promise<number> {
  await db();
  return Order.countDocuments({ status: NEW_ORDER_STATUS, staffViewedBy: { $ne: new Types.ObjectId(staffId) } });
}

/** Records that this staff member opened the order. Leaves updatedAt alone: viewing is not a change to the order. */
export async function markOrderViewed(orderId: Types.ObjectId, staffId: string): Promise<void> {
  await db();
  const id = new Types.ObjectId(staffId);
  await Order.updateOne({ _id: orderId, staffViewedBy: { $ne: id } }, { $addToSet: { staffViewedBy: id } }, { timestamps: false });
}
