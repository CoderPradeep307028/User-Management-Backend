const express = require('express');
const { check, validationResult } = require('express-validator');
const Task = require('../models/Task');
const Project = require('../models/Project');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET api/tasks
// @desc    Get all tasks for user
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    let tasks;

    if (req.user.role === 'admin') {
      tasks = await Task.find()
        .populate('project', 'name')
        .populate('assignedTo', 'name email');
    } else {
      // Get projects user is involved in
      const projects = await Project.find({
        $or: [
          { owner: req.user.id },
          { members: req.user.id },
        ],
      }).select('_id');

      const projectIds = projects.map(p => p._id);
      tasks = await Task.find({ project: { $in: projectIds } })
        .populate('project', 'name')
        .populate('assignedTo', 'name email');
    }

    res.json(tasks);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/tasks/:projectId
// @desc    Get tasks for a project
// @access  Private
router.get('/:projectId', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ msg: 'Project not found' });
    }

    // Check if user has access to project
    if (project.owner.toString() !== req.user.id && !project.members.includes(req.user.id)) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignedTo', 'name email');
    res.json(tasks);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/tasks
// @desc    Create a task
// @access  Private
router.post('/', [
  auth,
  check('title', 'Title is required').not().isEmpty(),
  check('project', 'Project is required').not().isEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { title, description, project, assignedTo, priority, dueDate } = req.body;

  try {
    const projectDoc = await Project.findById(project);
    if (!projectDoc) {
      return res.status(404).json({ msg: 'Project not found' });
    }

    // Check if user has access to project
    if (projectDoc.owner.toString() !== req.user.id && !projectDoc.members.includes(req.user.id)) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    const task = new Task({
      title,
      description,
      project,
      assignedTo,
      priority,
      dueDate,
    });

    await task.save();
    res.json(task);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/tasks/:id
// @desc    Update a task
// @access  Private
router.put('/:id', auth, async (req, res) => {
  const { title, description, assignedTo, status, priority, dueDate } = req.body;

  try {
    let task = await Task.findById(req.params.id).populate('project');
    if (!task) {
      return res.status(404).json({ msg: 'Task not found' });
    }

    // Check if user has access to project
    const project = task.project;
    if (project.owner.toString() !== req.user.id && !project.members.includes(req.user.id)) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    task = await Task.findByIdAndUpdate(
      req.params.id,
      { $set: { title, description, assignedTo, status, priority, dueDate } },
      { new: true }
    );

    res.json(task);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route   DELETE api/tasks/:id
// @desc    Delete a task
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    let task = await Task.findById(req.params.id).populate('project');
    if (!task) {
      return res.status(404).json({ msg: 'Task not found' });
    }

    // Check if user has access to project
    const project = task.project;
    if (project.owner.toString() !== req.user.id && !project.members.includes(req.user.id)) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    await Task.findByIdAndRemove(req.params.id);
    res.json({ msg: 'Task removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;