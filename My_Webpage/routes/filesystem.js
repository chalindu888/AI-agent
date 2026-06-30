import express from 'express';
import fs from 'fs';
import path from 'path';
import { authenticateToken } from './auth.js';

const router = express.Router();

// Define the root workspace path relative to server location
// We default to the directory containing package.json or process.cwd()
const WORKSPACE_ROOT = path.resolve(process.cwd());

// Helper to check and resolve safe paths
function getSafePath(relativePath) {
  if (!relativePath) return WORKSPACE_ROOT;
  const resolved = path.resolve(WORKSPACE_ROOT, relativePath);
  const relative = path.relative(WORKSPACE_ROOT, resolved);
  
  // Verify it doesn't try to escape the workspace root using .. traversal
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Access denied: path is outside the workspace root');
  }
  return resolved;
}

// Get workspace directory structure
router.get('/list', authenticateToken, async (req, res) => {
  const targetDir = req.query.path || '';
  try {
    const safePath = getSafePath(targetDir);
    const files = await fs.promises.readdir(safePath, { withFileTypes: true });
    
    const result = files
      .filter(f => f.name !== 'node_modules' && f.name !== '.git')
      .map(file => {
        const filePath = path.join(targetDir, file.name).replace(/\\/g, '/');
        return {
          name: file.name,
          path: filePath,
          isDir: file.isDirectory(),
          size: file.isFile() ? fs.statSync(path.join(safePath, file.name)).size : 0
        };
      });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read directory: ' + err.message });
  }
});

// Create new file or folder
router.post('/create', authenticateToken, async (req, res) => {
  const { path: relativePath, isDir, content } = req.body;
  if (!relativePath) return res.status(400).json({ error: 'Path is required' });

  try {
    const safePath = getSafePath(relativePath);
    if (isDir) {
      await fs.promises.mkdir(safePath, { recursive: true });
      res.json({ message: 'Directory created successfully', path: relativePath });
    } else {
      // Ensure parent directory exists
      await fs.promises.mkdir(path.dirname(safePath), { recursive: true });
      await fs.promises.writeFile(safePath, content || '', 'utf8');
      res.json({ message: 'File created successfully', path: relativePath });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to create resource: ' + err.message });
  }
});

// Read file contents
router.get('/read', authenticateToken, async (req, res) => {
  const relativePath = req.query.path;
  if (!relativePath) return res.status(400).json({ error: 'Path is required' });

  try {
    const safePath = getSafePath(relativePath);
    const content = await fs.promises.readFile(safePath, 'utf8');
    res.json({ path: relativePath, content });
  } catch (err) {
    res.status(500).json({ error: 'Failed to read file: ' + err.message });
  }
});

// Edit / overwrite file contents
router.put('/write', authenticateToken, async (req, res) => {
  const { path: relativePath, content } = req.body;
  if (!relativePath || content === undefined) {
    return res.status(400).json({ error: 'Path and content are required' });
  }

  try {
    const safePath = getSafePath(relativePath);
    await fs.promises.writeFile(safePath, content, 'utf8');
    res.json({ message: 'File updated successfully', path: relativePath });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update file: ' + err.message });
  }
});

// Rename file or directory
router.post('/rename', authenticateToken, async (req, res) => {
  const { oldPath, newPath } = req.body;
  if (!oldPath || !newPath) {
    return res.status(400).json({ error: 'oldPath and newPath are required' });
  }

  try {
    const safeOldPath = getSafePath(oldPath);
    const safeNewPath = getSafePath(newPath);
    await fs.promises.rename(safeOldPath, safeNewPath);
    res.json({ message: 'Resource renamed successfully', oldPath, newPath });
  } catch (err) {
    res.status(500).json({ error: 'Failed to rename: ' + err.message });
  }
});

// Delete file or directory
router.delete('/delete', authenticateToken, async (req, res) => {
  const relativePath = req.body.path;
  if (!relativePath) return res.status(400).json({ error: 'Path is required' });

  try {
    const safePath = getSafePath(relativePath);
    const stat = await fs.promises.stat(safePath);
    
    if (stat.isDirectory()) {
      await fs.promises.rm(safePath, { recursive: true, force: true });
    } else {
      await fs.promises.unlink(safePath);
    }
    res.json({ message: 'Resource deleted successfully', path: relativePath });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete resource: ' + err.message });
  }
});

export default router;
