/**
 * src/middleware/auth.js — Supabase JWT Verification Middleware
 *
 * Responsibility:
 *   - Extracts the Bearer token from the Authorization header
 *   - Validates the token via supabase.auth.getUser()
 *   - Attaches the validated user object to req.user
 *   - Returns 401 if invalid or missing
 *
 * Usage: Apply to any route that requires authentication
 *   router.get('/protected', auth, handler)
 */

const { supabase } = require('../config/supabase');

const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Authorization header missing or malformed. Expected: Bearer <token>',
      });
    }

    const token = authHeader.split(' ')[1];

    // Validate JWT via Supabase — this also checks expiry
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token.',
      });
    }

    // Attach user to request for downstream handlers
    req.user = data.user;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = auth;
