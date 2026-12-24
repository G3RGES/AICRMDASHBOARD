import { Task, TASK_STATUSES, TASK_PRIORITIES } from "./../models/Task.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {
  optionalEnum,
  optionalObjectId,
  pickAllowed,
  requireObjectId,
  v,
} from "../utils/validate.js";

const taskFields = {
  title: v.string(300),
  description: v.string(5000),
  dueDate: v.date,
  status: v.enum(TASK_STATUSES),
  priority: v.enum(TASK_PRIORITIES),
  relatedLead: v.objectId,
  relatedContact: v.objectId,
};

export const getTask = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };
  const status = optionalEnum(req.query.status, TASK_STATUSES, "status");
  const priority = optionalEnum(req.query.priority, TASK_PRIORITIES, "priority");
  const relatedLead = optionalObjectId(req.query.relatedLead, "relatedLead");

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (relatedLead) filter.relatedLead = relatedLead;

  const tasks = await Task.find(filter)
    .sort({ status: 1, dueDate: 1, createdAt: -1 })
    .populate("relatedLead", "name company")
    .populate("relatedContact", "name company");

  res.status(200).json({ success: true, count: tasks.length, tasks });
});

export const createTask = asyncHandler(async (req, res) => {
  const data = pickAllowed(req.body, taskFields);
  if (data.status === "Completed") data.completedAt = new Date();
  const task = await Task.create({ ...data, owner: req.user._id });
  res.status(201).json({ success: true, task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const updates = pickAllowed(req.body, taskFields);

  if (updates.status === "Completed") {
    updates.completedAt = new Date();
  } else if (updates.status) {
    updates.completedAt = null;
  }

  const task = await Task.findOneAndUpdate(
    { owner: req.user._id, _id: requireObjectId(req.params.id) },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!task) throw new ApiError(404, "Task not found");
  res.json({ success: true, task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });
  if (!task) {
    throw new ApiError(404, "Task not found");
  }
  res.json({ success: true, message: "Task deleted" });
});
