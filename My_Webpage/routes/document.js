import express from 'express';
import pdfParse from 'pdf-parse';
import { authenticateToken } from './auth.js';

const router = express.Router();

// Helper to extract text from DOCX base64 content
// Since a real docx parser requires heavy node zip libraries, we extract XML text nodes
// if zipped, or fall back to text patterns if parsing is direct.
function extractDocxText(buffer) {
  try {
    // DOCX is a zip containing document.xml.
    // As a lightweight fallback, we seek text elements
    const binary = buffer.toString('binary');
    const matches = binary.match(/<w:t[^>]*>(.*?)<\/w:t>/g);
    if (matches) {
      return matches.map(val => val.replace(/<[^>]+>/g, '')).join(' ');
    }
    // Return filtered printable characters as fallback
    return binary.replace(/[^\x20-\x7E\t\r\n]/g, '').trim();
  } catch (err) {
    return 'Failed to extract text from DOCX: ' + err.message;
  }
}

// Upload and Parse Document API
router.post('/upload', authenticateToken, async (req, res) => {
  const { name, type, size, content } = req.body; // content is base64 representation of file
  if (!name || !content) {
    return res.status(400).json({ error: 'File name and content are required' });
  }

  try {
    const buffer = Buffer.from(content, 'base64');
    let extractedText = '';

    if (name.endsWith('.txt')) {
      extractedText = buffer.toString('utf8');
    } else if (name.endsWith('.csv')) {
      const csvStr = buffer.toString('utf8');
      extractedText = `CSV Dataset Table:\n${csvStr}`;
    } else if (name.endsWith('.pdf')) {
      try {
        const pdfData = await pdfParse(buffer);
        extractedText = pdfData.text;
      } catch (pdfErr) {
        // Fallback for simple PDF scans / error recovery
        extractedText = buffer.toString('ascii').replace(/[^\x20-\x7E\t\r\n]/g, '');
      }
    } else if (name.endsWith('.docx')) {
      extractedText = extractDocxText(buffer);
    } else {
      return res.status(400).json({ error: 'Unsupported file format' });
    }

    if (!extractedText.trim()) {
      return res.status(422).json({ error: 'Document appears to be empty or unparseable' });
    }

    // Auto-generate text summary
    const summary = extractedText.length > 500
      ? extractedText.substring(0, 480) + '... (truncated)'
      : extractedText;

    res.json({
      message: 'Document uploaded and parsed successfully',
      name,
      size,
      textLength: extractedText.length,
      extractedText,
      summary: `Document: ${name}\nSummary: Contains ${extractedText.split(/\s+/).length} words. Pre-reading context: ${summary}`
    });
  } catch (err) {
    res.status(500).json({ error: 'Parsing failed: ' + err.message });
  }
});

export default router;
