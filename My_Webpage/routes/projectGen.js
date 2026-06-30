import express from 'express';
import fs from 'fs';
import path from 'path';
import { authenticateToken } from './auth.js';

const router = express.Router();
const WORKSPACE_ROOT = path.resolve(process.cwd());

// Helper to write files recursively
async function writeProjectFile(projectDir, filePath, content) {
  const fullPath = path.join(projectDir, filePath);
  await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.promises.writeFile(fullPath, content.trim(), 'utf8');
}

// Generate project endpoint
router.post('/generate', authenticateToken, async (req, res) => {
  const { template, name } = req.body;
  if (!template || !name) {
    return res.status(400).json({ error: 'Template type and project name are required' });
  }

  // Safe folder name
  const safeName = name.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const projectDir = path.join(WORKSPACE_ROOT, 'generated_projects', safeName);

  try {
    // Check if directory already exists
    if (fs.existsSync(projectDir)) {
      return res.status(400).json({ error: `Project folder 'generated_projects/${safeName}' already exists` });
    }

    // Scaffolding based on selected template
    if (template === 'mern') {
      await generateMERN(projectDir, name);
    } else if (template === 'react') {
      await generateReact(projectDir, name);
    } else if (template === 'node') {
      await generateNodeAPI(projectDir, name);
    } else if (template === 'chatbot') {
      await generateAIChatbot(projectDir, name);
    } else if (template === 'portfolio') {
      await generatePortfolio(projectDir, name);
    } else if (template === 'ecommerce') {
      await generateEcommerce(projectDir, name);
    } else if (template === 'blog') {
      await generateBlog(projectDir, name);
    } else if (template === 'task') {
      await generateTaskManager(projectDir, name);
    } else if (template === 'hospital') {
      await generateHospital(projectDir, name);
    } else if (template === 'pharmacy') {
      await generatePharmacy(projectDir, name);
    } else {
      return res.status(400).json({ error: 'Unsupported template type' });
    }

    res.json({
      message: `Project '${name}' generated successfully!`,
      path: `generated_projects/${safeName}`,
      structure: [
        'package.json',
        'server.js',
        'models/',
        'routes/',
        'public/'
      ]
    });
  } catch (err) {
    res.status(500).json({ error: 'Project generation failed: ' + err.message });
  }
});

// Template generators definition
async function generateMERN(dir, name) {
  // package.json
  await writeProjectFile(dir, 'package.json', JSON.stringify({
    name, version: '1.0.0', type: 'module',
    scripts: { start: 'node server.js' },
    dependencies: { express: '^4.19.2', mongoose: '^8.3.1', dotenv: '^16.4.5', cors: '^2.8.5' }
  }, null, 2));

  // server.js
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/${name}')
  .then(() => console.log('MERN database connected'))
  .catch(err => console.error(err));

app.get('/api', (req, res) => res.json({ message: 'Welcome to ${name} MERN API' }));

app.listen(5000, () => console.log('Server running on port 5000'));
  `);

  // db model
  await writeProjectFile(dir, 'models/Item.js', `
import mongoose from 'mongoose';
const ItemSchema = new mongoose.Schema({
  title: String,
  completed: { type: Boolean, default: false }
});
export default mongoose.model('Item', ItemSchema);
  `);

  // public files
  await writeProjectFile(dir, 'public/index.html', `
<!DOCTYPE html>
<html>
<head><title>${name}</title><link rel="stylesheet" href="style.css"></head>
<body>
  <h1>Welcome to ${name} (MERN Stack)</h1>
  <div id="root">Loading frontend...</div>
  <script src="app.js"></script>
</body>
</html>
  `);

  await writeProjectFile(dir, 'public/style.css', `
body { font-family: system-ui; background: #0f172a; color: #f8fafc; text-align: center; padding: 40px; }
  `);

  await writeProjectFile(dir, 'public/app.js', `
document.getElementById('root').innerHTML = '<p>Frontend client script loaded successfully. API is live at :5000/api</p>';
  `);
}

async function generateReact(dir, name) {
  await writeProjectFile(dir, 'package.json', JSON.stringify({
    name, version: '1.0.0', type: 'module',
    scripts: { dev: 'vite' },
    dependencies: { react: '^18.3.1', 'react-dom': '^18.3.1' }
  }, null, 2));

  await writeProjectFile(dir, 'index.html', `
<!DOCTYPE html>
<html>
<head><title>${name}</title></head>
<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>
  `);

  await writeProjectFile(dir, 'src/main.jsx', `
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
  `);

  await writeProjectFile(dir, 'src/App.jsx', `
import React from 'react';
export default function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', textAlign: 'center', padding: '50px' }}>
      <h1>Welcome to ${name} React Application</h1>
      <p>Happy coding with AI Agent Assistant!</p>
    </div>
  );
}
  `);
}

async function generateNodeAPI(dir, name) {
  await writeProjectFile(dir, 'package.json', JSON.stringify({
    name, version: '1.0.0', type: 'module',
    scripts: { start: 'node index.js' },
    dependencies: { express: '^4.19.2', morgan: '^1.10.0' }
  }, null, 2));

  await writeProjectFile(dir, 'index.js', `
import express from 'express';
const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'OK', time: new Date() }));
app.get('/api/users', (req, res) => res.json([{ id: 1, name: 'AI Admin' }]));

app.listen(3000, () => console.log('API service running on port 3000'));
  `);
}

async function generateAIChatbot(dir, name) {
  await writeProjectFile(dir, 'package.json', JSON.stringify({
    name, version: '1.0.0', type: 'module',
    dependencies: { express: '^4.19.2', openai: '^4.38.3' }
  }, null, 2));

  await writeProjectFile(dir, 'server.js', `
import express from 'express';
import { OpenAI } from 'openai';

const app = express();
app.use(express.json());
app.use(express.static('public'));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'dummy_key' });

app.post('/chat', async (req, res) => {
  const { message } = req.body;
  try {
    const comp = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: message }]
    });
    res.json({ reply: comp.choices[0].message.content });
  } catch (err) {
    res.json({ reply: 'Mock AI: This is a placeholder chatbot. Configure a real key to communicate.' });
  }
});

app.listen(3000, () => console.log('Chatbot listening on port 3000'));
  `);

  await writeProjectFile(dir, 'public/index.html', `
<!DOCTYPE html>
<html>
<head><title>AI Chatbot</title></head>
<body style="font-family: sans-serif; max-width: 600px; margin: 40px auto; padding: 20px;">
  <h2>${name} Assistant</h2>
  <div id="chat" style="height: 300px; border: 1px solid #ccc; padding: 10px; overflow-y: scroll; margin-bottom: 10px;"></div>
  <input id="input" style="width: 80%; padding: 8px;" placeholder="Say hi..." />
  <button onclick="send()">Send</button>
  <script>
    async function send() {
      const input = document.getElementById('input');
      const chat = document.getElementById('chat');
      const msg = input.value;
      if(!msg) return;
      chat.innerHTML += '<div><b>You:</b> ' + msg + '</div>';
      input.value = '';
      
      const res = await fetch('/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ message: msg })
      });
      const data = await res.json();
      chat.innerHTML += '<div><b>AI:</b> ' + data.reply + '</div>';
      chat.scrollTop = chat.scrollHeight;
    }
  </script>
</body>
</html>
  `);
}

async function generatePortfolio(dir, name) {
  await writeProjectFile(dir, 'index.html', `
<!DOCTYPE html>
<html>
<head>
  <title>${name}</title>
  <style>
    body { font-family: system-ui; margin: 0; background: #000; color: #fff; text-align: center; }
    header { padding: 80px 20px; background: linear-gradient(to right, #6366f1, #a855f7); }
    .content { padding: 40px; max-width: 800px; margin: 0 auto; }
  </style>
</head>
<body>
  <header>
    <h1>Hi, I am an AI Engineer</h1>
    <p>Creating futuristic automated software applications</p>
  </header>
  <div class="content">
    <h2>Projects Portfolio</h2>
    <p>Check out my latest AI integrations built using Node, Mongoose, and OpenAI.</p>
  </div>
</body>
</html>
  `);
}

async function generateEcommerce(dir, name) {
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
const app = express();

const products = [
  { id: 1, name: 'Neural Processor', price: 999.00 },
  { id: 2, name: 'Quantum Core', price: 2499.00 }
];

app.get('/api/products', (req, res) => res.json(products));
app.listen(3000, () => console.log('E-Commerce backend ready'));
  `);
}

async function generateBlog(dir, name) {
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
const app = express();

const posts = [
  { id: 1, title: 'AI agent revolution', body: 'Agentic frameworks are the future.' }
];

app.get('/api/posts', (req, res) => res.json(posts));
app.listen(3000, () => console.log('Blog system initialized'));
  `);
}

async function generateTaskManager(dir, name) {
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
const app = express();

const tasks = [
  { id: 1, text: 'Train local vector store', done: false }
];

app.get('/api/tasks', (req, res) => res.json(tasks));
app.listen(3000, () => console.log('Task Management Service Running'));
  `);
}

async function generateHospital(dir, name) {
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
const app = express();

const records = [
  { id: 101, patient: 'Alice Carter', doctor: 'Dr. Brain', status: 'Admitted' }
];

app.get('/api/patients', (req, res) => res.json(records));
app.listen(3000, () => console.log('Hospital Management Server online'));
  `);
}

async function generatePharmacy(dir, name) {
  await writeProjectFile(dir, 'server.js', `
import express from 'express';
const app = express();

const inventory = [
  { id: 1, medicine: 'Paracetamol', quantity: 500, price: 2.50 }
];

app.get('/api/inventory', (req, res) => res.json(inventory));
app.listen(3000, () => console.log('Pharmacy inventory portal running'));
  `);
}

export default router;
