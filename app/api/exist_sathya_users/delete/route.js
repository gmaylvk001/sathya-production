import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import ExistSathyaUser from "@/models/ExistSathyaUser";
import {
  deleteMovedExistUsers,
  invalidateExistUsersCache,
  isRowMoved,
  setsForExistRows,
} from "@/lib/existSathyaUsersList";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function DELETE(req) {
  await dbConnect();

  try {
    const body = await req.json();

    // Bulk: delete every exist row already present in live Users.
    if (body.move_status === "moved" || body.mode === "moved") {
      const result = await deleteMovedExistUsers();
      const message =
        result.deletedCount === 0
          ? "No moved users found to delete"
          : result.deletedCount === 1
            ? "1 moved user deleted successfully"
            : `${result.deletedCount} moved users deleted successfully`;

      return NextResponse.json({
        success: true,
        message,
        deletedCount: result.deletedCount,
        matchedMoved: result.matchedMoved,
        move_status: "moved",
      });
    }

    const ids = Array.isArray(body.userIds)
      ? body.userIds
      : body.userId
        ? [body.userId]
        : [];

    const validIds = [...new Set(ids.map(String))].filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );

    if (!validIds.length) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    // Selected bulk with movedOnly: delete only moved rows among the ids.
    if (body.movedOnly === true) {
      const rows = await ExistSathyaUser.find(
        { _id: { $in: validIds } },
        { exist_id: 1, email: 1, phone: 1 }
      ).lean();
      const sets = await setsForExistRows(rows);
      const movedIds = rows.filter((row) => isRowMoved(row, sets)).map((row) => row._id);
      if (!movedIds.length) {
        return NextResponse.json({
          success: true,
          message: "No moved users in the selection",
          deletedCount: 0,
          skippedUnmoved: rows.length,
        });
      }
      const result = await ExistSathyaUser.deleteMany({ _id: { $in: movedIds } });
      invalidateExistUsersCache();
      return NextResponse.json({
        success: true,
        message: `${result.deletedCount} moved user(s) deleted successfully`,
        deletedCount: result.deletedCount,
        skippedUnmoved: rows.length - movedIds.length,
      });
    }

    const result = await ExistSathyaUser.deleteMany({ _id: { $in: validIds } });
    invalidateExistUsersCache();

    if (!result.deletedCount) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const message =
      result.deletedCount === 1
        ? "User deleted successfully"
        : `${result.deletedCount} users deleted successfully`;

    return NextResponse.json({
      success: true,
      message,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("Error deleting exist sathya user:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
