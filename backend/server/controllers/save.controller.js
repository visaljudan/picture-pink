import { saveService } from "../services/save.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getAllSavesByUserID = asyncHandler(async (req, res) => {
  const saves = await saveService.getSavesByUserId(req.params.user_id, req.user);
  return sendSuccess(
    res,
    200,
    saves.length > 0 ? "Saves found" : "No records found!",
    saves
  );
});

export const changeSave = asyncHandler(async (req, res) => {
  const { action, save } = await saveService.toggleSave(req.body, req.user);
  if (action === "deleted") {
    return sendSuccess(res, 200, "Save deleted successfully", save);
  }
  return sendSuccess(res, 201, "Save created successfully", save);
});
