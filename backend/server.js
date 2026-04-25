const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

const pool = new Pool({
   user: process.env.DB_USER || 'postgres',
   host: process.env.DB_HOST || 'localhost',
   database: process.env.DB_NAME || 'tododb',
   password: process.env.DB_PASSWORD || 'postgres',
   port: Number(process.env.DB_PORT || 5432),
   allowExitOnIdle: process.env.NODE_ENV === 'test',
});

app.get('/health', (req, res) => {
   res.json({ status: 'healthy', version: '1.0.0' });
});

// GET todos
app.get('/api/todos', async (req, res) => {
   try {
      const result = await pool.query('SELECT * FROM todos ORDER BY id');
      res.json(result.rows);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

function parseTodoId(id) {
   const parsedId = Number.parseInt(id, 10);
   return Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
}

function validateTitle(title) {
   if (typeof title !== 'string' || title.trim().length === 0) {
      return 'Title is required';
   }

   return null;
}

app.post('/api/todos', async (req, res) => {
   try {
      const { title, completed = false } = req.body;

      const titleError = validateTitle(title);
      if (titleError) {
         return res.status(400).json({ error: titleError });
      }

      if (typeof completed !== 'boolean') {
         return res.status(400).json({ error: 'Completed must be a boolean' });
      }

      const result = await pool.query(
         'INSERT INTO todos(title, completed) VALUES($1, $2) RETURNING *',
         [title.trim(), completed]
      );
      res.status(201).json(result.rows[0]);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

app.delete('/api/todos/:id', async (req, res) => {
   try {
      const id = parseTodoId(req.params.id);
      if (!id) {
         return res.status(400).json({ error: 'Invalid todo id' });
      }

      const result = await pool.query(
         'DELETE FROM todos WHERE id = $1 RETURNING *',
         [id]
      );

      if (result.rowCount === 0) {
         return res.status(404).json({ error: 'Todo not found' });
      }

      res.json({ message: 'Todo deleted', todo: result.rows[0] });
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

app.put('/api/todos/:id', async (req, res) => {
   try {
      const id = parseTodoId(req.params.id);
      if (!id) {
         return res.status(400).json({ error: 'Invalid todo id' });
      }

      const existing = await pool.query('SELECT * FROM todos WHERE id = $1', [id]);
      if (existing.rowCount === 0) {
         return res.status(404).json({ error: 'Todo not found' });
      }

      const currentTodo = existing.rows[0];
      const nextTitle = req.body.title === undefined ? currentTodo.title : req.body.title;
      const nextCompleted = req.body.completed === undefined ? currentTodo.completed : req.body.completed;

      const titleError = validateTitle(nextTitle);
      if (titleError) {
         return res.status(400).json({ error: titleError });
      }

      if (typeof nextCompleted !== 'boolean') {
         return res.status(400).json({ error: 'Completed must be a boolean' });
      }

      const result = await pool.query(
         'UPDATE todos SET title = $1, completed = $2 WHERE id = $3 RETURNING *',
         [nextTitle.trim(), nextCompleted, id]
      );

      res.json(result.rows[0]);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

const port = process.env.PORT || 8080;

if (require.main === module && process.env.NODE_ENV !== 'test') {
   app.listen(port, () => {
      console.log(`Backend running on port ${port}`);
   });
}

module.exports = app;
