// Questions (CRUD + search), answers, best answer, resolved status and likes.
const express = require('express');
const { pool } = require('../db');
const { requireLogin, toId } = require('../middleware');

const router = express.Router();

// Find a question by id. Returns undefined if it doesn't exist.
async function findQuestion(id) {
  const result = await pool.query('SELECT * FROM questions WHERE id = $1', [id]);
  return result.rows[0];
}

// Load a question that the logged-in user OWNS.
// Sends 404/403 and returns null if not found / not the owner.
async function findOwnQuestion(req, res) {
  const id = toId(req.params.id);
  const question = id && (await findQuestion(id));
  if (!question) {
    res.status(404).render('error', { message: '質問が見つかりません' });
    return null;
  }
  if (question.user_id !== req.session.user.id) {
    res.status(403).render('error', { message: '自分の質問だけ操作できます' });
    return null;
  }
  return question;
}

// Check title and body. Returns an error message, or null if OK.
function validateQuestion(title, body) {
  if (!title || title.length > 100) return 'タイトルは1〜100文字で入力してください';
  if (!body) return '本文を入力してください';
  return null;
}

// ============ READ: question list + search / filter / sort ============
// GET /?q=keyword&status=open|resolved&sort=new|answers&mine=1
router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const status = req.query.status || 'all';
  const sort = req.query.sort || 'new';
  const mine = req.query.mine === '1' && req.session.user;

  // Build the WHERE part step by step. Values go into "params" and are referenced
  // as $1, $2, ... so user input is never pasted directly into SQL (prevents SQL injection).
  const conditions = [];
  const params = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(q.title ILIKE $${params.length} OR q.body ILIKE $${params.length})`);
  }
  if (status === 'open') conditions.push('q.is_resolved = FALSE');
  if (status === 'resolved') conditions.push('q.is_resolved = TRUE');
  if (mine) {
    params.push(req.session.user.id);
    conditions.push(`q.user_id = $${params.length}`);
  }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const orderBy =
    sort === 'answers' ? 'answer_count DESC, q.created_at DESC' : 'q.created_at DESC';

  const result = await pool.query(
    `SELECT q.id, q.title, q.is_resolved, q.created_at, u.username,
            (SELECT COUNT(*) FROM answers a WHERE a.question_id = q.id)::int AS answer_count
       FROM questions q
       JOIN users u ON u.id = q.user_id
       ${where}
      ORDER BY ${orderBy}`,
    params
  );

  res.render('index', { questions: result.rows, q, status, sort, mine });
});

// ============ CREATE: new question ============
// GET /questions/new : show the form
router.get('/questions/new', requireLogin, (req, res) => {
  res.render('questions/new', { error: null, title: '', body: '' });
});

// POST /questions : save the question (is_resolved defaults to FALSE = unresolved)
router.post('/questions', requireLogin, async (req, res) => {
  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  const error = validateQuestion(title, body);
  if (error) return res.render('questions/new', { error, title, body });

  const result = await pool.query(
    'INSERT INTO questions (user_id, title, body) VALUES ($1, $2, $3) RETURNING id',
    [req.session.user.id, title, body]
  );
  res.redirect(`/questions/${result.rows[0].id}`);
});

// ============ READ: question detail ============
router.get('/questions/:id', async (req, res) => {
  const id = toId(req.params.id);
  const qResult = await pool.query(
    `SELECT q.*, u.username FROM questions q JOIN users u ON u.id = q.user_id WHERE q.id = $1`,
    [id]
  );
  const question = qResult.rows[0];
  if (!question) return res.status(404).render('error', { message: '質問が見つかりません' });

  // Answers with their like count and whether *I* liked each one.
  const myId = req.session.user ? req.session.user.id : null;
  const aResult = await pool.query(
    `SELECT a.id, a.body, a.created_at, u.username,
            (SELECT COUNT(*) FROM likes l WHERE l.answer_id = a.id)::int AS like_count,
            EXISTS (SELECT 1 FROM likes l WHERE l.answer_id = a.id AND l.user_id = $2) AS liked
       FROM answers a
       JOIN users u ON u.id = a.user_id
      WHERE a.question_id = $1
      ORDER BY a.created_at`,
    [id, myId]
  );

  const isOwner = myId === question.user_id;
  res.render('questions/show', { question, answers: aResult.rows, isOwner });
});

// ============ UPDATE: edit question (owner only) ============
router.get('/questions/:id/edit', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;
  res.render('questions/edit', { error: null, question });
});

router.post('/questions/:id/edit', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;

  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  const error = validateQuestion(title, body);
  if (error) return res.render('questions/edit', { error, question: { ...question, title, body } });

  await pool.query(
    'UPDATE questions SET title = $1, body = $2, updated_at = NOW() WHERE id = $3',
    [title, body, question.id]
  );
  res.redirect(`/questions/${question.id}`);
});

// ============ DELETE: delete question (owner only) ============
router.post('/questions/:id/delete', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;
  await pool.query('DELETE FROM questions WHERE id = $1', [question.id]);
  res.redirect('/');
});

// ============ Resolved status: flip unresolved <-> resolved (owner only) ============
router.post('/questions/:id/status', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;
  await pool.query('UPDATE questions SET is_resolved = NOT is_resolved WHERE id = $1', [
    question.id,
  ]);
  res.redirect(`/questions/${question.id}`);
});

// ============ Answer: post an answer + notify the question's author ============
router.post('/questions/:id/answers', requireLogin, async (req, res) => {
  const id = toId(req.params.id);
  const question = id && (await findQuestion(id));
  if (!question) return res.status(404).render('error', { message: '質問が見つかりません' });

  const body = (req.body.body || '').trim();
  if (!body) return res.redirect(`/questions/${id}`);

  const me = req.session.user;
  await pool.query('INSERT INTO answers (question_id, user_id, body) VALUES ($1, $2, $3)', [
    id,
    me.id,
    body,
  ]);

  // Notify the asker (but not when they answer their own question).
  if (question.user_id !== me.id) {
    await pool.query(
      'INSERT INTO notifications (user_id, question_id, message) VALUES ($1, $2, $3)',
      [question.user_id, id, `${me.username} さんがあなたの質問「${question.title}」に回答しました`]
    );
  }
  res.redirect(`/questions/${id}`);
});

// ============ Best answer: choose / un-choose (owner only) ============
router.post('/questions/:id/best', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;

  const answerId = toId(req.body.answer_id);
  // Make sure the answer really belongs to this question.
  const check = await pool.query('SELECT id FROM answers WHERE id = $1 AND question_id = $2', [
    answerId,
    question.id,
  ]);
  if (check.rows.length === 0) return res.redirect(`/questions/${question.id}`);

  // Clicking the current best answer again removes it.
  const newBest = question.best_answer_id === answerId ? null : answerId;
  await pool.query('UPDATE questions SET best_answer_id = $1 WHERE id = $2', [
    newBest,
    question.id,
  ]);
  res.redirect(`/questions/${question.id}`);
});

// ============ Like: toggle like on an answer ============
router.post('/answers/:id/like', requireLogin, async (req, res) => {
  const answerId = toId(req.params.id);
  const answer = await pool.query('SELECT question_id FROM answers WHERE id = $1', [answerId]);
  if (answer.rows.length === 0) return res.status(404).render('error', { message: '回答が見つかりません' });

  const userId = req.session.user.id;
  // Try to remove my like. If nothing was removed, I hadn't liked it yet -> add it.
  const removed = await pool.query('DELETE FROM likes WHERE user_id = $1 AND answer_id = $2', [
    userId,
    answerId,
  ]);
  if (removed.rowCount === 0) {
    await pool.query('INSERT INTO likes (user_id, answer_id) VALUES ($1, $2)', [userId, answerId]);
  }
  res.redirect(`/questions/${answer.rows[0].question_id}#answer-${answerId}`);
});

module.exports = router;
