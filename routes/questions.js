// Questions (CRUD + search), answers, best answer, resolved status and likes.
const express = require('express');
const { pool } = require('../db');
const { requireLogin, toId } = require('../middleware');
const CATEGORIES = require('../categories');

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
    res.status(404).render('error', { message: '指定された質問は存在しません' });
    return null;
  }
  if (question.user_id !== req.session.user.id) {
    res.status(403).render('error', { message: '自分の質問だけ操作できます' });
    return null;
  }
  return question;
}

// Server-side check of the form values. Returns an error message, or null if OK.
// (The browser's "required" attribute can be bypassed, so the server must check too.)
function validateQuestion(title, body, category) {
  if (!title || title.length > 100) return 'タイトルは1〜100文字で入力してください';
  if (!body) return '本文を入力してください';
  if (!CATEGORIES.includes(category)) return 'カテゴリを選択してください';
  return null;
}

// ============ READ: question list + search / filter / sort ============
// GET /?q=keyword&category=...&status=open|resolved&sort=new|answers&mine=1
router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const category = req.query.category || '';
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
  if (category) {
    params.push(category);
    conditions.push(`q.category = $${params.length}`);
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
    `SELECT q.id, q.title, q.category, q.is_resolved, q.created_at, u.username,
            (SELECT COUNT(*) FROM answers a WHERE a.question_id = q.id)::int AS answer_count
       FROM questions q
       JOIN users u ON u.id = q.user_id
       ${where}
      ORDER BY ${orderBy}`,
    params
  );

  res.render('index', {
    questions: result.rows,
    categories: CATEGORIES,
    q,
    category,
    status,
    sort,
    mine,
    isFiltered: conditions.length > 0, // true when any search condition was used
  });
});

// ============ CREATE: new question ============
// GET /questions/new : show the empty form
router.get('/questions/new', requireLogin, (req, res) => {
  res.render('questions/new', {
    error: null,
    title: '',
    body: '',
    category: '',
    categories: CATEGORIES,
  });
});

// POST /questions : save the question
router.post('/questions', requireLogin, async (req, res) => {
  // (1) Receive the form values. name="title" in the form -> req.body.title
  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  const category = req.body.category || '';

  // (2) Check them on the server. If invalid, show the form again with the error.
  const error = validateQuestion(title, body, category);
  if (error) {
    return res.status(400).render('questions/new', {
      error,
      title,
      body,
      category,
      categories: CATEGORIES,
    });
  }

  // (3) INSERT into the DB. The author is the logged-in user (req.session.user.id).
  //     is_resolved is not given, so the DB default FALSE (= unresolved) is used.
  const result = await pool.query(
    'INSERT INTO questions (user_id, title, body, category) VALUES ($1, $2, $3, $4) RETURNING id',
    [req.session.user.id, title, body, category]
  );

  // (4) Go to the new question's page. RETURNING id gave us the new id.
  res.redirect(`/questions/${result.rows[0].id}`);
});

// ============ READ: question detail ============
// Shared by GET /questions/:id and by the answer form (to show an error message).
async function renderQuestionPage(req, res, id, answerError = null) {
  const qResult = await pool.query(
    `SELECT q.*, u.username FROM questions q JOIN users u ON u.id = q.user_id WHERE q.id = $1`,
    [id]
  );
  const question = qResult.rows[0];
  if (!question) {
    return res.status(404).render('error', { message: '指定された質問は存在しません' });
  }

  // Answers with their like count and whether *I* liked each one.
  const myId = req.session.user ? req.session.user.id : null;
  const aResult = await pool.query(
    `SELECT a.id, a.user_id, a.body, a.created_at, u.username,
            (SELECT COUNT(*) FROM likes l WHERE l.answer_id = a.id)::int AS like_count,
            EXISTS (SELECT 1 FROM likes l WHERE l.answer_id = a.id AND l.user_id = $2) AS liked
       FROM answers a
       JOIN users u ON u.id = a.user_id
      WHERE a.question_id = $1
      ORDER BY a.created_at`,
    [id, myId]
  );

  const isOwner = myId === question.user_id;
  res.status(answerError ? 400 : 200).render('questions/show', {
    question,
    answers: aResult.rows,
    isOwner,
    answerError,
  });
}

router.get('/questions/:id', async (req, res) => {
  await renderQuestionPage(req, res, toId(req.params.id));
});

// ============ UPDATE: edit question (owner only) ============
// GET /questions/:id/edit : show the form filled with the current values
router.get('/questions/:id/edit', requireLogin, async (req, res) => {
  const question = await findOwnQuestion(req, res);
  if (!question) return;
  res.render('questions/edit', { error: null, question, categories: CATEGORIES });
});

// POST /questions/:id/edit : save the changes
router.post('/questions/:id/edit', requireLogin, async (req, res) => {
  // (1) Identify WHICH question: the :id in the URL. findOwnQuestion also checks
  //     that it exists (404) and that I am its author (403).
  const question = await findOwnQuestion(req, res);
  if (!question) return;

  // (2) Receive and check the new values.
  const title = (req.body.title || '').trim();
  const body = (req.body.body || '').trim();
  const category = req.body.category || '';
  const error = validateQuestion(title, body, category);
  if (error) {
    return res.status(400).render('questions/edit', {
      error,
      question: { ...question, title, body, category },
      categories: CATEGORIES,
    });
  }

  // (3) UPDATE only the row whose id matches (WHERE id = $4).
  await pool.query(
    'UPDATE questions SET title = $1, body = $2, category = $3, updated_at = NOW() WHERE id = $4',
    [title, body, category, question.id]
  );

  // (4) Back to the detail page, which now shows the new values.
  res.redirect(`/questions/${question.id}`);
});

// ============ DELETE: delete question (owner only) ============
router.post('/questions/:id/delete', requireLogin, async (req, res) => {
  // (1) Identify the question from the URL and check that I am the author.
  const question = await findOwnQuestion(req, res);
  if (!question) return;

  // (2) DELETE the question row.
  //     Its answers are deleted automatically by the DB, because answers.question_id
  //     is declared with "ON DELETE CASCADE" in schema.sql.
  //     (Likes on those answers and notifications about the question are removed the same way.)
  await pool.query('DELETE FROM questions WHERE id = $1', [question.id]);

  // (3) Back to the list.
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
  if (!question) {
    return res.status(404).render('error', { message: '指定された質問は存在しません' });
  }

  const body = (req.body.body || '').trim();
  if (!body) {
    return renderQuestionPage(req, res, id, '回答の本文を入力してください');
  }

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

// ============ Answer: delete MY answer ============
router.post('/answers/:id/delete', requireLogin, async (req, res) => {
  const answerId = toId(req.params.id);
  const result = await pool.query('SELECT * FROM answers WHERE id = $1', [answerId]);
  const answer = result.rows[0];
  if (!answer) {
    return res.status(404).render('error', { message: '指定された回答は存在しません' });
  }
  if (answer.user_id !== req.session.user.id) {
    return res.status(403).render('error', { message: '自分の回答だけ削除できます' });
  }

  // If this answer was the best answer, clear it first so nothing points to a deleted answer.
  await pool.query('UPDATE questions SET best_answer_id = NULL WHERE best_answer_id = $1', [
    answerId,
  ]);
  // Likes on this answer are deleted automatically (likes.answer_id has ON DELETE CASCADE).
  await pool.query('DELETE FROM answers WHERE id = $1', [answerId]);
  res.redirect(`/questions/${answer.question_id}`);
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
  if (check.rows.length === 0) {
    return res.status(404).render('error', { message: '指定された回答は存在しません' });
  }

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
  if (answer.rows.length === 0) {
    return res.status(404).render('error', { message: '指定された回答は存在しません' });
  }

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
