// Small helper functions shared by the routes.

// Put this in front of a route to allow logged-in users only.
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

// Turn the ":id" part of a URL into a number. Returns null if it is not a valid id.
function toId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = { requireLogin, toId };
