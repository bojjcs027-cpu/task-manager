/**
 * models/Task.js
 * Defines the Task schema. Each task is owned by a User
 * and can have one of three statuses.
 */

const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema(
  {
    title: {
      type:     String,
      required: [true, 'Task title is required'],
      trim:     true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type:    String,
      trim:    true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    status: {
      type:    String,
      enum:    ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
    },
    priority: {
      type:    String,
      enum:    ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    // Reference to the User who created this task
    createdBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },
  },
  { timestamps: true }   // Adds createdAt and updatedAt automatically
);

// Index for faster queries filtered by owner
TaskSchema.index({ createdBy: 1, status: 1 });

module.exports = mongoose.model('Task', TaskSchema);
