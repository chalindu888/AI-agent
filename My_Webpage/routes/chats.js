import express from 'express';
import { Chat, Message } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

// Get all chats for authenticated user
router.get('/', authenticateToken, async (req, res) => {
  const { search } = req.query;
  try {
    let query = { userId: req.user.id };
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    // Sort pinned chats first, then newest first
    const chats = await Chat.find(query).sort({ pinned: -1, createdAt: -1 });
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve chats: ' + err.message });
  }
});

// Create new chat
router.post('/', authenticateToken, async (req, res) => {
  const { title } = req.body;
  try {
    const chat = new Chat({
      userId: req.user.id,
      title: title || 'New Chat'
    });
    await chat.save();
    res.status(201).json(chat);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create chat' });
  }
});

// Update chat (Rename / Pin)
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { title, pinned } = req.body;
  try {
    const chat = await Chat.findOne({ _id: id, userId: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    if (title !== undefined) chat.title = title;
    if (pinned !== undefined) chat.pinned = pinned;

    await chat.save();
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update chat' });
  }
});

// Delete chat and its messages
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const chat = await Chat.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    // Delete all messages in the chat
    await Message.deleteMany({ chatId: id });
    res.json({ message: 'Chat and messages deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete chat' });
  }
});

// Get messages in a chat
router.get('/:id/messages', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const chat = await Chat.findOne({ _id: id, userId: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const messages = await Message.find({ chatId: id }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve messages' });
  }
});

// Add message to chat
router.post('/:id/messages', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { role, content, modelUsed, tokensUsed, responseTime } = req.body;

  if (!role || !content) {
    return res.status(400).json({ error: 'Role and content are required' });
  }

  try {
    const chat = await Chat.findOne({ _id: id, userId: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const msg = new Message({
      chatId: id,
      role,
      content,
      modelUsed: modelUsed || '',
      tokensUsed: tokensUsed || 0,
      responseTime: responseTime || 0
    });
    await msg.save();
    res.status(201).json(msg);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save message' });
  }
});

// Export chat history as PDF template
router.get('/:id/export', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const chat = await Chat.findOne({ _id: id, userId: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const messages = await Message.find({ chatId: id }).sort({ timestamp: 1 });

    // We output a print-friendly HTML format that the browser triggers print dialog on
    let htmlContent = `
      <html>
        <head>
          <title>${chat.title} - Chat Export</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; line-height: 1.5; }
            .header { border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
            .chat-title { font-size: 24px; font-weight: bold; }
            .date { color: #666; font-size: 14px; }
            .msg { margin-bottom: 20px; padding: 12px; border-radius: 6px; }
            .user { background: #f0f4f8; border-left: 4px solid #0056b3; }
            .ai { background: #f7f9fa; border-left: 4px solid #28a745; }
            .role { font-weight: bold; margin-bottom: 4px; font-size: 14px; text-transform: uppercase; }
            .content { white-space: pre-wrap; font-size: 15px; }
            .meta { font-size: 11px; color: #888; margin-top: 8px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="chat-title">${chat.title}</div>
            <div class="date">Exported on: ${new Date().toLocaleString()}</div>
          </div>
          ${messages.map(m => `
            <div class="msg ${m.role}">
              <div class="role">${m.role === 'user' ? 'User' : 'AI Assistant'}</div>
              <div class="content">${m.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
              ${m.role === 'ai' && m.modelUsed ? `<div class="meta">Model: ${m.modelUsed} | Tokens: ${m.tokensUsed} | Time: ${m.responseTime}ms</div>` : ''}
            </div>
          `).join('')}
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `;

    res.setHeader('Content-Type', 'text/html');
    res.send(htmlContent);
  } catch (err) {
    res.status(500).json({ error: 'Failed to export chat: ' + err.message });
  }
});

export default router;
